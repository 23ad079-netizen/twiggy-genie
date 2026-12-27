import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { openPool } from '../../packages/db/pool.ts'
import { migrate } from '../../packages/db/migrate.ts'
import { worker } from './fixtures.mjs'
import { transport } from './transport.mjs'
import { quota } from './quota.mjs'
import { recovery } from './recovery.mjs'
import { stream } from './stream.mjs'
const hex = (n) => randomBytes(n).toString('hex')
const read = (f) => readFileSync(f, 'utf8')
export async function account(w) {
  const r = await fetch(w.origin + '/api/signup', {
    method: 'POST',
    headers: { origin: w.origin, 'content-type': 'application/json' },
    body: JSON.stringify({
      email: randomUUID() + '@example.org',
      password: hex(18),
      profile: {
        city: 'Bengaluru',
        diet: 'veg',
        allergens: [],
        budget: 3000,
        lat: 13.04221,
        lng: 77.61355,
        address: 'test',
      },
    }),
  })
  assert.equal(r.status, 201)
  const headers = {
    cookie: r.headers.get('set-cookie').split(';')[0],
    'x-csrf-token': r.headers.get('x-csrf-token'),
    'content-type': 'application/json',
  }
  return {
    headers,
    post: (target, path, data) =>
      fetch(target.origin + '/api/' + path, {
        method: 'POST',
        headers: { ...headers, origin: target.origin },
        body: JSON.stringify(data),
      }),
  }
}
async function run() {
  assert(
    !Object.entries(process.env).some(
      ([k, v]) =>
        v && /^(PG|.*DATABASE_URL|NEON|GROQ|QUOTE_KEY|VERCEL|TWIGGY_HOSTED|PUBLIC_ORIGIN)/i.test(k),
    ),
  )
  const mode = process.argv[2] ?? 'all'
  assert(
    ['all', 'observe', 'focus', 'failures', 'browser', 'isolated', 'slow', 'gate'].includes(mode) &&
      process.argv.length <= 3,
  )
  const password = read('.twiggy/cluster.local')
  assert(password === read('.twiggy/data/twiggy.local'))
  const database = 'twiggy_test_' + hex(8),
    role = 'tg_check_' + hex(10)
  const connect = (database) =>
    openPool({ host: '127.0.0.1', port: 55439, user: 'twiggy_test', database, password })
  const admin = connect('postgres')
  let made = false,
    created = false,
    db,
    a,
    b
  const config = { database, role, password, key: randomBytes(32).toString('base64') }
  const start = performance.now()
  try {
    const info = (
      await admin.query(
        "select current_setting('data_directory') dir,current_user u,inet_server_port() port",
      )
    ).rows[0]
    assert.equal(realpathSync.native(info.dir).toLowerCase(), resolve('.twiggy/data').toLowerCase())
    assert(info.u === 'twiggy_test' && info.port === 55439)
    await admin.query('CREATE DATABASE ' + database)
    made = true
    await admin.query('CREATE ROLE ' + role + ' NOLOGIN NOINHERIT')
    created = true
    db = connect(database)
    const sql = async (q, v) => (await db.query(q, v)).rows
    assert.equal((await sql('select current_database() d'))[0].d, database)
    await migrate(db)
    if (['browser', 'isolated', 'slow', 'gate'].includes(mode)) {
      config.browser = mode !== 'isolated'
      config.slow = mode === 'slow'
      config.isolated = mode === 'isolated'
      await sql(
        "INSERT INTO restaurants VALUES ('R001','Chaat Hub 1','Bengaluru','South Indian','South Indian favourites in Bengaluru, cooked fresh.',13.04221,77.61355,4.7,'10:00','23:00',true,2)",
      )
      await sql(
        "INSERT INTO dishes VALUES ('D0001','R001','Mysore Masala Dosa','veg',false,4,'{}',34300,10,4.1)",
      )
    }
    await sql(
      "INSERT INTO restaurants VALUES ('R999','Dosa Cafe 21','Bengaluru','South Indian','Synthetic breakfast',13.04221,77.61355,4.5,'06:00','14:00',true,2)",
    )
    await sql(
      "INSERT INTO dishes VALUES ('D9999','R999','Mysore Masala Dosa','veg',false,2,'{}',35000,10,4.5)",
    )
    const grants =
      read('scripts/runtime-grants.sql') +
      '\nBEGIN;\n' +
      read('scripts/runtime-agent-grants.sql').split('-- BEGIN DELTA')[1]
    await sql(grants.replaceAll('twiggy_runtime', role).replaceAll('twiggy_genie', database))
    await admin.end()
    if (mode === 'gate') {
      await (await import('./private/gate-test.mjs')).check(db, role)
      return
    }
    a = await worker(config)
    b = await worker(config)
    assert(a.pid !== b.pid && a.boot !== b.boot)
    console.log('workers', a.pid, b.pid)
    const test = async (name, fn) => {
      const t = performance.now()
      try {
        const metrics = await fn()
        const [r] = await sql(
          "select count(*)::int idle from pg_stat_activity where datname=current_database() and state like 'idle in transaction%'",
        )
        assert.equal(r.idle, 0)
        console.log(
          JSON.stringify({ name, ms: Math.round(performance.now() - t), ...metrics, ...r }),
        )
      } catch (e) {
        console.log('FAILED', name)
        throw e
      }
    }
    const ctx = {
      async contend(name, launch) {
        const c = await db.connect()
        try {
          await c.query('BEGIN')
          await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', ['model/' + name])
          const pending = launch()
          let queued = 0
          try {
            for (let i = 0; i < 80 && queued < 2; i++) {
              const r = await c.query(
                "select count(*)::int n from pg_locks where locktype='advisory' and not granted and database=(select oid from pg_database where datname=current_database())",
              )
              queued = r.rows[0].n
              if (queued < 2) await new Promise((done) => setTimeout(done, 10))
            }
          } finally {
            await c.query('ROLLBACK')
          }
          const wins = await pending
          assert.equal(queued, 2)
          return { wins, queued }
        } finally {
          c.release(true)
        }
      },
      a,
      b,
      sql,
      test,
      account,
      async restart() {
        await a.close()
        a = await worker(config)
        assert(a.boot !== ctx.a.boot)
        ctx.a = a
        return a
      },
    }
    if (mode === 'all' || mode === 'observe') {
      await recovery(ctx)
      await stream(ctx)
    }
    if (mode === 'isolated') {
      await (await import('./isolated.mjs')).isolated(ctx)
    } else if (mode === 'slow') {
      await test('slow', () => import('./browser.mjs').then((m) => m.slow(a, sql)))
    } else if (mode === 'browser') {
      const { rehearse } = await import('./browser.mjs')
      await test('browser E/F', () => rehearse(a.origin, sql))
    } else if (mode !== 'focus') {
      await transport(ctx)
      if (mode !== 'observe') await quota(ctx)
    }
    if (mode === 'observe')
      await test('bounded passive evidence', async () => {
        const boots = new Set([ctx.firstBoot])
        const events = []
        for (const w of [a, b]) {
          const { passive } = await w.rpc('stats')
          const counts = new Map()
          for (const row of passive) {
            assert(
              Object.keys(row).every((k) =>
                ['request_id', 'boot', 'event', 'ms', 'child'].includes(k),
              ),
            )
            boots.add(row.boot)
            counts.set(row.request_id, (counts.get(row.request_id) ?? 0) + 1)
            events.push(row.event)
          }
          assert(Math.max(...counts.values()) <= 24)
        }
        assert.equal(boots.size, 3)
        for (const e of [
          'premature_close',
          'finished',
          'turn_replay',
          'turn_committed',
          'chat_timer_cleared',
          'stream_timer_cleared',
          'history_event',
        ])
          assert(events.includes(e), e)
        for (const e of ['placement_requested', 'placement_returned'])
          assert.equal(events.filter((x) => x === e).length, 3)
        return { boots: boots.size, rows: events.length }
      })
    if (mode === 'all' || mode === 'focus')
      await test('keyboard empty cart', async () => {
        const metrics = await b.rpc('focus')
        assert.equal(metrics.plans, 0)
        return metrics
      })
    for (const w of [a, b]) {
      const s = await w.rpc('stats')
      assert.equal(s.active + s.leased + s.waiting + s.timers + s.listener + s.failed, 0)
      assert.equal(s.disposed, s.started)
      assert(s.peak <= 2)
      console.log('worker', w.pid, 'peak', s.peak, 'disposed', s.disposed)
    }
    assert(performance.now() - start < 600000)
  } finally {
    await Promise.allSettled([a?.close(), b?.close()])
    await db?.end()
    if (!admin.ended) await admin.end()
    const clean = connect('postgres')
    try {
      if (made) await clean.query('DROP DATABASE ' + database)
      if (created) await clean.query('DROP ROLE ' + role)
      console.log('fixtures released', Math.round(performance.now() - start), 'ms')
    } finally {
      await clean.end()
    }
  }
}
run().catch((e) => {
  console.error(
    e.code ?? e.name,
    e.stack
      ?.split('\n')
      .filter((l) => l.includes(' at ') && l.includes('checkpoint-h'))
      .slice(0, 4),
  )
  process.exitCode = 1
})
