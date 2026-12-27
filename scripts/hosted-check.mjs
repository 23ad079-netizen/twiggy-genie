import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { hostedPool } from '../packages/db/neon.mjs'
import { transaction } from '../packages/db/dist/pool.js'
import { digest, pins, totals } from './hosted-catalogue-checks.mjs'
import { stage, verifyCatalogue } from '../packages/db/dist/seed.js'
import { safeFailure } from './hosted-error.mjs'
if (process.env.TWIGGY_REMOTE !== 'approved-7b' || process.env.NEON_DIRECT_URL)
  throw Error('Runtime verification approval required')
let db, operation = 'configuration'
const progress = value => { operation = value }
const marker = randomUUID()
// Expand only the reviewed grant grammar into data, never execute the grant file.
function requiredRights() {
  const sql=readFileSync(new URL('./runtime-grants.sql',import.meta.url),'utf8')
  const rights=[]
  for(const [,priv,columns,tables] of sql.matchAll(/GRANT (SELECT|INSERT|UPDATE|DELETE)(?: \(([\w,]+)\))? ON ([\w,\s]+?) TO twiggy_runtime;/g)){
    for(const rel of tables.split(/,\s*/))
      for(const col of columns?.split(',') ?? [null]) rights.push({rel,col,priv})
  }
  assert.equal(new Set(rights.map(r=>r.rel+'.'+r.col)).size,47)
  return rights
}
const effectiveSql = `SELECT bool_and(CASE WHEN col IS NULL THEN
    has_table_privilege('public.'||rel,priv) AND NOT has_table_privilege('public.'||rel,priv||' WITH GRANT OPTION')
  ELSE
    has_column_privilege('public.'||rel,col,priv) AND NOT has_column_privilege('public.'||rel,col,priv||' WITH GRANT OPTION')
  END IS TRUE) AND has_database_privilege(current_database(),'CONNECT')
  AND has_schema_privilege('public','USAGE') AS ok
  FROM jsonb_to_recordset($1::jsonb) AS rights(rel text,col text,priv text)`
try {
  db = hostedPool(process.env)
  delete process.env.NEON_POOL_URL
  assert.equal(db.options.max, 2)
  const data = stage()
  assert.equal(data.source_digest, digest)
  operation = 'connect'
  const start = performance.now()
  const first = await db.connect()
  try {
    assert(first.connection.stream.encrypted && first.connection.stream.authorized)
    operation = 'runtime-identity'
    const r = (
      await first.query(`select current_database() db,current_user as role,
 (select count(*)::int from restaurants) venues,(select count(*)::int from dishes) dishes,
 (select source_digest from seed_runs) digest,
 current_user<>session_user or not rolcanlogin or rolinherit or rolsuper or rolcreatedb or rolcreaterole or rolreplication or rolbypassrls
 or exists(select 1 from pg_auth_members where member=pg_roles.oid)
 or has_database_privilege(current_database(),'CREATE') or has_database_privilege(current_database(),'TEMP')
 or has_schema_privilege('public','CREATE') or has_column_privilege('dishes','price','UPDATE')
 or has_column_privilege('quote_envelopes','ciphertext','SELECT') as unsafe
 from pg_roles where rolname=current_user`)
    ).rows[0]
    assert.deepEqual(r, {
      db: 'twiggy_genie',
      role: 'twiggy_runtime',
      venues: 120,
      dishes: 3000,
      digest,
      unsafe: false,
    })
    console.log('PASS pooled TLS, identity and counts. First connection plus query ms',Math.round(performance.now()-start))
    operation='effective-rights'
    assert.equal((await first.query(effectiveSql,[JSON.stringify(requiredRights())])).rows[0].ok,true)
    console.log('PASS required effective permissions across 47 non-grantable scopes')
  } finally {
    first.release()
  }
  operation='reuse'
  const again = await db.connect()
  const reused = again === first
  again.release(true)
  assert(reused)
  operation = 'forced-reconnect'
  const fresh = await db.connect()
  try {
    assert.notEqual(fresh,first)
    assert(fresh.connection.stream.encrypted && fresh.connection.stream.authorized)
    assert.equal((await fresh.query('SELECT current_user AS login')).rows[0].login,'twiggy_runtime')
  } finally { fresh.release() }
  console.log('PASS client reuse and forced reconnect')
  // If a denial unexpectedly succeeds, throw inside the transaction so even DDL rolls back.
  for (const [label,sql] of Object.entries({
    schema:'CREATE SCHEMA check_'+marker.replaceAll('-',''),
    ddl:'CREATE TABLE public.check_'+marker.replaceAll('-','')+'(n int)',
    temporary:'CREATE TEMP TABLE check_'+marker.replaceAll('-','')+'(n int)',
    price:'UPDATE public.dishes SET price=price WHERE false',
    restaurant:'UPDATE public.restaurants SET name=name WHERE false',
    migration:'UPDATE public.twiggy_migrations SET digest=digest WHERE false',
    ciphertext:'SELECT ciphertext FROM public.quote_envelopes LIMIT 0',
    users:'UPDATE public.users SET state=state WHERE false',
    orders:'DELETE FROM public.orders WHERE false',
  })) {
    operation = 'deny-'+label
    await assert.rejects(transaction(db,async c=>{
      await c.query(sql)
      throw Error('Unexpected permission')
    }),{code:'42501'})
  }
  console.log('PASS nine runtime denials (42501)')
  operation='synthetic-rollback'
  const rollback = new Error('rollback control')
  await assert.rejects(
    transaction(db, async (c) => {
      assert.equal((await c.query('SHOW lock_timeout')).rows[0].lock_timeout,'2s')
      await c.query(
        "INSERT INTO users(id,kind,state,expires_at) VALUES($1,'EVAL','ACTIVE',clock_timestamp()+interval '1 minute')",
        [marker],
      )
      assert.equal((await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[marker])).rows.length,1)
      operation='lock-timeout'
      await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[marker])
      await assert.rejects(transaction(db,async peer=>{
        assert.equal(db.totalCount,2)
        assert(peer.connection.stream.encrypted && peer.connection.stream.authorized)
        assert.equal((await peer.query('SELECT id FROM users WHERE id=$1',[marker])).rows.length,0)
        await peer.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[marker])
      }),{code:'55P03'})
      operation='synthetic-rollback'
      throw rollback
    }),
    (e) => e === rollback,
  )
  assert.equal((await db.query('SELECT id FROM users WHERE id=$1', [marker])).rows.length, 0)
  console.log('PASS two-client bound, lock timeout (55P03), isolated write and rollback')
  operation='history'
  await transaction(db, async c=>{
    await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY')
    assert.deepEqual((await c.query('SELECT version,digest FROM public.twiggy_migrations ORDER BY version')).rows,pins)
    await totals(c,progress)
    await verifyCatalogue(c,data,progress)
  })
  operation='idle-check'
  assert.equal((await db.query(`SELECT count(*)::int AS n FROM pg_stat_activity
    WHERE datname=current_database() AND usename=current_user AND pid<>pg_backend_pid()
    AND state LIKE 'idle in transaction%'`)).rows[0].n,0)
  assert.equal(db.waitingCount,0)
  console.log('PASS six hashes, full catalogue, digest, no visible idle runtime transactions')
} catch (error) {
  console.error(JSON.stringify(safeFailure(error,'pooled',operation)))
  console.error('Pooled verification failed. Stop before deployment.')
  process.exitCode = 1
} finally {
  delete process.env.NEON_POOL_URL
  await db?.end()
}
