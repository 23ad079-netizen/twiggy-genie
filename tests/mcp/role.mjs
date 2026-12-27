import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'
import { transaction } from '../../packages/db/pool.ts'
import { migrate } from '../../packages/db/migrate.ts'
import { seed } from '../../packages/db/seed.ts'
import { exercise as suite } from './integration.mjs'

export async function exercise(action, db, connect) {
  const { name, version } = await transaction(
    db,
    async (c) =>
      (await c.query("select current_database() name,current_setting('server_version') version"))
        .rows[0],
  )
  assert.match(name, /^twiggy_test_[0-9a-f]{16}$/)
  await migrate(db)
  assert.equal((await seed(db)).status, 'imported')
  const role = `tg_check_${randomBytes(10).toString('hex')}`
  const grants = readFileSync('scripts/runtime-grants.sql', 'utf8')
    .replaceAll('twiggy_runtime', role)
    .replaceAll('twiggy_genie', name)
  let admin = await db.connect()
  let created = false,
    transactions = 0
  const scoped = (pool) => ({
    async connect() {
      const client = await pool.connect()
      return {
        release: (bad) => client.release(bad),
        async query(sql, args) {
          if (sql === 'BEGIN') {
            await client.query(sql)
            transactions++
            return client.query(`SET LOCAL ROLE ${role}`)
          }
          return client.query(sql, args)
        },
      }
    },
  })
  try {
    await admin.query(`CREATE ROLE ${role} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT`)
    created = true
    await admin.query(grants)
    await transaction(scoped(db), async (c) => {
      const user = (await c.query('SELECT current_user AS role')).rows[0]
      assert.equal(user.role, role)
    })
    for (const sql of [
      'CREATE TABLE public.unauthorized(i int)',
      'CREATE TEMP TABLE unauthorized(i int)',
      'CREATE SCHEMA unauthorized',
      'UPDATE dishes SET price=price',
      'UPDATE users SET state=state',
      'UPDATE orders SET total=total',
      'DELETE FROM orders',
      'SELECT ciphertext FROM quote_envelopes',
      'UPDATE twiggy_migrations SET digest=digest',
    ]) {
      await assert.rejects(
        transaction(scoped(db), (c) => c.query(sql)),
        { code: '42501' },
      )
    }
    console.log('PASS PostgreSQL', version, 'nine runtime privilege denials')
    admin.release()
    admin = null
    if (action === 'browser') {
      const delta = readFileSync('scripts/runtime-agent-grants.sql', 'utf8')
        .split('-- BEGIN DELTA')[1]
        .replaceAll('twiggy_runtime', role)
      await transaction(db, (c) => c.query(delta.replace('COMMIT;', '')))
      for (const sql of [
        'UPDATE turns SET fence=fence',
        'UPDATE quote_envelopes SET ciphertext=ciphertext',
        'UPDATE dishes SET price=price',
        'DELETE FROM orders',
      ])
        await assert.rejects(
          transaction(scoped(db), (c) => c.query(sql)),
          { code: '42501' },
        )
      await (await import('../browser/run.mjs')).browser(scoped(db), db)
      return
    }
    await suite(action, db, connect, scoped)
    assert(transactions > 100)
    console.log('PASS restricted application transactions', transactions)
  } finally {
    try {
      if (created) {
        admin ??= await db.connect()
        await admin.query('ROLLBACK')
        // This generated role owns nothing. Remove only its grants in this disposable DB.
        await admin.query(`REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM ${role}`)
        await admin.query(`REVOKE ALL PRIVILEGES ON SCHEMA public FROM ${role}`)
        await admin.query(`REVOKE ALL PRIVILEGES ON DATABASE ${name} FROM ${role}`)
        await admin.query(`DROP ROLE ${role}`)
        console.log('Removed generated local test role')
      }
    } finally {
      admin.release()
    }
  }
}
