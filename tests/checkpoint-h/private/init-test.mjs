import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import pg from 'pg'
import { migrate } from '../../../packages/db/migrate.ts'
import { dbName, role } from './policy.mjs'
import { inspect, prepare, checkPool } from './initialize.mjs'

const pw = readFileSync('.twiggy/cluster.local', 'utf8')
const ownerRole = 'h_b73162_owner'
const ownerPw = randomBytes(32).toString('hex')
const runtimePw = randomBytes(32).toString('hex')

const connect = (user, database, password) =>
  new pg.Client({ host: '127.0.0.1', port: 55439, user, database, password })

async function runWithDb(fn) {
  const admin = connect('twiggy_test', 'postgres', pw)
  let createdDb = false,
    createdOwner = false
  try {
    await admin.connect()
    const ex = (
      await admin.query(
        'select (select count(*)::int from pg_database where datname=$1) d,(select count(*)::int from pg_roles where rolname=$2) o,(select count(*)::int from pg_roles where rolname=$3) r',
        [dbName, ownerRole, role],
      )
    ).rows[0]
    assert.deepEqual(ex, { d: 0, o: 0, r: 0 }, 'pre-existing local objects found')
    await admin.query(`CREATE ROLE ${ownerRole} LOGIN CREATEROLE PASSWORD '${ownerPw}'`)
    createdOwner = true
    await admin.query(`CREATE DATABASE ${dbName} OWNER ${ownerRole}`)
    createdDb = true
    await admin.end()
    await fn()
  } finally {
    const clean = connect('twiggy_test', 'postgres', pw)
    await clean.connect()
    try {
      if (createdDb) await clean.query(`DROP DATABASE ${dbName} WITH (FORCE)`)
      await clean.query(`DROP ROLE IF EXISTS ${role}`)
      if (createdOwner) await clean.query(`DROP ROLE ${ownerRole}`)
    } finally {
      await clean.end()
    }
  }
}

async function verifyAllowedAndDenied() {
  const pool = new pg.Pool({
    host: '127.0.0.1',
    port: 55439,
    user: role,
    database: dbName,
    password: runtimePw,
    max: 2,
  })
  await checkPool(pool)

  const rt = connect(role, dbName, runtimePw)
  await rt.connect()
  try {
    const dishes = await rt.query(
      'SELECT id, restaurant_id, name, veg_type, jain_friendly, spice_level, price, prep_minutes, rating FROM dishes',
    )
    assert.equal(dishes.rowCount, 1)
    assert.equal(dishes.rows[0].id, 'D0001')
    assert.equal(dishes.rows[0].restaurant_id, 'R001')
    assert.equal(dishes.rows[0].jain_friendly, false)
    assert.equal(dishes.rows[0].spice_level, 2)
    assert.equal(dishes.rows[0].price, 34300)

    const rests = await rt.query('SELECT id, name, city FROM restaurants')
    assert.equal(rests.rowCount, 1)
    assert.equal(rests.rows[0].id, 'R001')

    await rt.query('BEGIN')
    await rt.query('INSERT INTO h_slots(slot, hop) VALUES (0, 0)')
    await assert.rejects(() => rt.query('SELECT * FROM h_slots'), { code: '42501' })
    await rt.query('ROLLBACK')

    await assert.rejects(() => rt.query("DELETE FROM restaurants WHERE id='R001'"), {
      code: '42501',
    })
    await assert.rejects(() => rt.query('CREATE TABLE public.forbidden_x(id int)'), {
      code: '42501',
    })
    await assert.rejects(
      () =>
        rt.query(
          "INSERT INTO restaurants (id, name, city, cuisine, description_raw, lat, lng, rating, opens, closes, is_open, price_band) VALUES ('R002','X','Y','Z','W',13,77,4,'10:00','22:00',true,1)",
        ),
      { code: '42501' },
    )
    await assert.rejects(() => rt.query('DROP TABLE restaurants'), { code: '42501' })
  } finally {
    await rt.end()
  }
}

async function verifyOwnerDriverPrecheck() {
  const db = connect(ownerRole, dbName, ownerPw)
  await db.connect()
  try {
    const r = await db.query(
      "select current_database()=$1 and current_user='h_b73162_owner' and not exists(select from h_slots) and not exists(select from users) as ok",
      [dbName],
    )
    assert.equal(r.rows[0].ok, true)
    const attrs = await db.query(
      'select rolcanlogin and not (rolinherit or rolcreatedb or rolcreaterole or rolsuper or rolreplication or rolbypassrls) and not exists(select from pg_auth_members where member=r.oid) as safe from pg_roles r where rolname=$1',
      [role],
    )
    assert.equal(attrs.rows[0].safe, true)
  } finally {
    await db.end()
  }
}

// 1. Clean setup end-to-end
await runWithDb(async () => {
  const db = connect(ownerRole, dbName, ownerPw)
  await db.connect()
  const steps = []
  try {
    await prepare(db, runtimePw, (s) => steps.push(s), 'clean')
  } finally {
    await db.end()
  }
  assert.deepEqual(steps, [
    'identity',
    'schema',
    'six hashes and empty state',
    'role',
    'grants',
    'fixture rows',
    'login and attributes',
  ])
  await verifyAllowedAndDenied()
  await verifyOwnerDriverPrecheck()
  console.log('PASS clean setup, grants, allowed/denied ops, driver precheck')
})

// 2. Resume setup (simulating post-42804 remote state: 6 migrations committed, 20 empty tables, no h_slots, no runtime role)
await runWithDb(async () => {
  const db = connect(ownerRole, dbName, ownerPw)
  await db.connect()
  const steps = []
  try {
    assert.equal(
      await migrate({ connect: async () => ({ query: db.query.bind(db), release() {} }) }),
      6,
    )
    await prepare(db, runtimePw, (s) => steps.push(s), 'resume')
  } finally {
    await db.end()
  }
  assert.deepEqual(steps, [
    'identity',
    'six hashes and empty state',
    'role',
    'grants',
    'fixture rows',
    'login and attributes',
  ])
  await verifyAllowedAndDenied()
  await verifyOwnerDriverPrecheck()
  console.log('PASS resume setup from 6-migration empty state')
})

// 3. Transaction rollback on failure + partial-state rejection + credential redaction
await runWithDb(async () => {
  const db = connect(ownerRole, dbName, ownerPw)
  await db.connect()
  try {
    assert.equal(
      await migrate({ connect: async () => ({ query: db.query.bind(db), release() {} }) }),
      6,
    )
    // Inject a failing INSERT inside prepare-like flow (simulated missing restaurant_id)
    const origQuery = db.query.bind(db)
    db.query = (sql, params) => {
      if (typeof sql === 'string' && sql.includes('INSERT INTO dishes')) {
        return origQuery(
          "INSERT INTO dishes VALUES ('D0001','Fixture Dosa','veg',false,2,'{}',34300,10,4.1)",
        )
      }
      return origQuery(sql, params)
    }
    let caught
    try {
      await prepare(db, runtimePw, () => {}, 'resume')
    } catch (e) {
      caught = e
    }
    db.query = origQuery
    assert.equal(caught?.code, '42804')
    assert(!String(caught?.message ?? '').includes(runtimePw))
    assert.equal((await db.query('SELECT rolname FROM pg_roles WHERE rolname=$1', [role])).rowCount, 0)
    assert.equal(
      (await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename='h_slots'"))
        .rowCount,
      0,
    )
    assert.equal((await db.query('SELECT id FROM restaurants')).rowCount, 0)

    // Partial-state checks: resume must reject non-empty app table
    await db.query(
      "INSERT INTO restaurants (id, name, city, cuisine, description_raw, lat, lng, rating, opens, closes, is_open, price_band) VALUES ('R001','Synthetic','Bengaluru','South Indian','x',13,77,4,'10:00','22:00',true,1)",
    )
    await assert.rejects(() => prepare(db, runtimePw, () => {}, 'resume'), /isolated policy refused/)
    await db.query("DELETE FROM restaurants WHERE id='R001'")

    // resume must reject clean (0-table) is tested indirectly; clean must reject existing tables
    await assert.rejects(() => prepare(db, runtimePw, () => {}, 'clean'), /isolated policy refused/)

    // inspect must reject existing runtime role
    await db.query(`CREATE ROLE ${role} NOLOGIN`)
    await assert.rejects(() => inspect(db), /isolated policy refused/)
    await db.query(`DROP ROLE ${role}`)

    // wrong database must be rejected
    console.log('PASS rollback on 42804, redaction, partial-state and role rejections')
  } finally {
    await db.end()
  }
})

// 4. Reject wrong owner / wrong database identity
{
  const wrongDb = connect('twiggy_test', 'postgres', pw)
  await wrongDb.connect()
  try {
    await assert.rejects(() => inspect(wrongDb), /isolated policy refused/)
    console.log('PASS identity mismatch rejection')
  } finally {
    await wrongDb.end()
  }
}
