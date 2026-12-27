import assert from 'node:assert/strict'
import { getCACertificates } from 'node:tls'
import { hostedPool } from '../packages/db/neon.mjs'
import { migrations } from '../packages/db/dist/migrate.js'
import { stage, seedInTransaction, verifyCatalogue } from '../packages/db/dist/seed.js'
import { digest, pins, inspect, totals } from './hosted-catalogue-checks.mjs'
import { safeFailure } from './hosted-error.mjs'

export async function checkRepeat(db, status) {
  const progress = (op, failed, activity) => {
    if (activity) status.activity = [...new Set([...(status.activity ?? []), ...activity])]
    status.operation = op
    status.failed = failed
  }
  progress('source')
  const data = stage()
  assert.equal(data.source_digest, digest)
  assert.deepEqual(migrations.map(m => ({version:String(m.folderMillis),digest:m.hash})), pins)
  let previous
  for (const phase of ['repeat','independent']) {
    status.phase = phase
    progress('connect')
    const c = await db.connect()
    try {
      assert.notEqual(c, previous)
      progress('verify-tls')
      assert(c.connection.stream.encrypted && c.connection.stream.authorized)
      progress('begin-read-only')
      await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
      await c.query("SET LOCAL statement_timeout='9s'; SET LOCAL lock_timeout='2s'; SET LOCAL idle_in_transaction_session_timeout='10s'; SET LOCAL search_path=public,pg_catalog")
      await inspect(c, progress, true)
      if (phase === 'repeat') {
        const result = await seedInTransaction(c, data, progress, 'verify-existing')
        assert.deepEqual(result, {status:'unchanged', restaurants:120, dishes:3000, source_digest:digest})
        await totals(c, progress)
      } else {
        await totals(c, progress)
        await verifyCatalogue(c, data, progress)
      }
      progress('rollback')
      await c.query('ROLLBACK')
      previous = c
    } finally {
      c.release(true)
    }
  }
}

if (import.meta.main) {
  const status = {phase:'configuration',operation:'node-version'}
  let db
  try {
    assert.equal(process.version,'v24.24.0')
    status.operation = 'conflicting-settings'
    assert(!process.env.TWIGGY_BOOTSTRAP && !process.env.TWIGGY_SEED_RECOVERY && !process.env.NEON_POOL_URL)
    status.operation = 'load-ca-bundle'
    assert(process.env.NODE_EXTRA_CA_CERTS && getCACertificates('extra').length > 0)
    status.operation = 'tls-policy'
    assert(process.env.NODE_TLS_REJECT_UNAUTHORIZED !== '0')
    status.operation = 'endpoint-options'
    db = hostedPool(process.env,true)
    delete process.env.NEON_DIRECT_URL
    await checkRepeat(db,status)
    if (status.activity) console.log('Advisory only, unmet session conditions:',status.activity.join(', '))
    console.log('PASS read-only repeat and independent full catalogue verification')
    console.log('Migration hashes matched 6 | migrations applied 0')
    console.log('Seed verified 120 3000 unchanged | seeds 1')
    console.log('Duplicates 0 | orphans 0 | incorrect menus 0')
    console.log('Source digest',digest)
  } catch (error) {
    console.error(JSON.stringify({...safeFailure(error,status.phase,status.operation),failed:status.failed,activity:status.activity}))
    process.exitCode = 1
  } finally {
    delete process.env.NEON_DIRECT_URL
    delete process.env.NEON_DIRECT_HOST
    await db?.end()
  }
}
