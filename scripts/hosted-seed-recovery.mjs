import assert from 'node:assert/strict'
import { getCACertificates } from 'node:tls'
import { digest, pins, inspect, totals } from './hosted-catalogue-checks.mjs'
import { hostedPool } from '../packages/db/neon.mjs'
import { migrations } from '../packages/db/dist/migrate.js'

import { stage, seedInTransaction, verifyCatalogue } from '../packages/db/dist/seed.js'
import { transaction } from '../packages/db/dist/pool.js'
import { safeFailure } from './hosted-error.mjs'

async function empty(c,progress) {
  progress('empty-catalogue')
  const {rows} = await c.query(`SELECT (SELECT count(*)::int FROM public.seed_runs) AS runs,
    (SELECT count(*)::int FROM public.restaurants) AS venues,
    (SELECT count(*)::int FROM public.dishes) AS items`)
  assert.deepEqual(rows,[{runs:0,venues:0,items:0}])
}

// The CLI supplies a direct TLS pool. Tests exercise this transaction on disposable PostgreSQL.
export async function recover(db, status) {
  const progress = op => { status.operation = op }
  status.phase='preflight'
  progress('source')
  const data=stage()
  assert.equal(data.source_digest,digest)
  assert.equal(data.places.length,120)
  assert.equal(data.menu.length,3000)
  assert.deepEqual(migrations.map(m=>({version:String(m.folderMillis),digest:m.hash})),pins)
  async function checkedClient(){
    progress('connection')
    const c=await db.connect()
    try {
      assert(c.connection.stream.encrypted && c.connection.stream.authorized)
      return c
    } catch(e) { c.release(true); throw e }
  }
  const first=await checkedClient()
  try {
    await inspect(first,progress)
    await empty(first,progress)
    status.phase='transaction'
    progress('begin')
    // Keep the same verified socket through COMMIT. The outer finally always discards it.
    await transaction({connect:async()=>({query:first.query.bind(first),release(){}})},async c=>{
      progress('locks')
      await c.query('SELECT pg_advisory_xact_lock(7459001)')
      await c.query('LOCK TABLE public.twiggy_migrations,public.seed_runs,public.restaurants,public.dishes IN SHARE ROW EXCLUSIVE MODE')
      await inspect(c,progress)
      await empty(c,progress)
      const result=await seedInTransaction(first,data,progress)
      assert.equal(result.status,'imported')
      await totals(c,progress)
      progress('commit')
    })
    status.phase='post-commit'
  } finally { first.release(true) }
  const fresh=await checkedClient()
  try {
    assert.notEqual(first,fresh)
    await fresh.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
    await fresh.query("SET LOCAL statement_timeout='9s'; SET LOCAL lock_timeout='2s'; SET LOCAL idle_in_transaction_session_timeout='10s'; SET LOCAL search_path=public,pg_catalog")
    await inspect(fresh,progress)
    await totals(fresh,progress)
    await verifyCatalogue(fresh,data,progress)
    progress('finish-read-only')
    await fresh.query('ROLLBACK')
  } finally { fresh.release(true) }
}

if (import.meta.main) {
  const status={phase:'authorization',operation:'configuration'}
  let pool
  try {
    assert.equal(process.version,'v24.24.0')
    assert.equal(process.env.TWIGGY_SEED_RECOVERY,'one-attempt-7b')
    assert(!process.env.TWIGGY_BOOTSTRAP && !process.env.NEON_POOL_URL)
    assert(process.env.NODE_EXTRA_CA_CERTS && getCACertificates('extra').length>0)
    assert(process.env.NODE_TLS_REJECT_UNAUTHORIZED!=='0')
    pool=hostedPool(process.env,true)
    delete process.env.NEON_DIRECT_URL
    delete process.env.TWIGGY_SEED_RECOVERY
    await recover(pool,status)
    console.log('PASS seed-only recovery and fresh read-only verification')
    console.log('Migrations unchanged 6 | restaurants 120 | dishes 3000 | seeds 1')
    console.log('Duplicates 0 | orphans 0 | incorrect menus 0')
    console.log('Source digest',digest)
  } catch(error) {
    console.error(JSON.stringify(safeFailure(error,status.phase,status.operation)))
    console.error('STOP. Do not retry. Inspect committed state before any further action.')
    process.exitCode=1
  } finally {
    delete process.env.NEON_DIRECT_URL
    delete process.env.NEON_DIRECT_HOST
    delete process.env.TWIGGY_SEED_RECOVERY
    await pool?.end()
  }
}
