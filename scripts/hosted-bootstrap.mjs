import assert from 'node:assert/strict'
import { safeFailure } from './hosted-error.mjs'
import { hostedPool } from '../packages/db/neon.mjs'
import { migrate, migrations } from '../packages/db/dist/migrate.js'
import { seed, stage } from '../packages/db/dist/seed.js'

const mode = process.env.TWIGGY_BOOTSTRAP
if (!['approved-7b', 'repeat-7b'].includes(mode) || process.env.NEON_POOL_URL)
  throw Error('Direct migration approval required')
const repeat = mode === 'repeat-7b'
const digest = 'e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6'
const db = hostedPool(process.env, true)
async function history() {
  const { rows } = await db.query('SELECT version,digest FROM public.twiggy_migrations ORDER BY version')
  assert.deepEqual(rows, migrations.map(m => ({ version: String(m.folderMillis), digest: m.hash })))
}
let phase = 'source'
let operation = 'preflight'
try {
  assert.equal(stage().source_digest, digest)
  assert.equal(migrations.length, 6)
  phase = 'target'
  const client = await db.connect()
  try {
    assert(client.connection.stream.encrypted && client.connection.stream.authorized)
    const { rows: [row] } = await client.query(`SELECT
      current_database()='twiggy_genie' AND current_user='twiggy_genie_owner'
      AND current_user=session_user AND pg_get_userbyid(datdba)=current_user
      AND current_setting('server_version_num')::int/10000=18
      AND current_schema()='public' AND NOT EXISTS(SELECT FROM pg_roles WHERE rolname='twiggy_runtime') AS ok,
      NOT EXISTS(SELECT FROM pg_class WHERE relnamespace='public'::regnamespace)
      AND NOT EXISTS(SELECT FROM pg_proc WHERE pronamespace='public'::regnamespace)
      AND NOT EXISTS(SELECT FROM pg_type WHERE typnamespace='public'::regnamespace) AS empty
      FROM pg_database WHERE datname=current_database()`)
    assert(row.ok && row.empty === !repeat)
  } finally {
    client.release()
  }
  if (repeat) {
    await history()
    assert.equal((await db.query('SELECT source_digest FROM public.seed_runs')).rows[0]?.source_digest, digest)
  }
  phase = 'migration'
  const applied = await migrate(db)
  assert.equal(applied, repeat ? 0 : 6)
  await history()
  console.log('Migrations applied', applied)
  phase = 'seed'
  const result = await seed(db, step => { operation = step })
  operation = 'post-commit'
  assert.equal(result.source_digest, digest)
  assert.equal(result.status, repeat ? 'unchanged' : 'imported')
  console.log('Seed verified', result.restaurants, result.dishes, result.status)
  console.log('Source digest', result.source_digest)
} catch (error) {
  console.error(JSON.stringify(safeFailure(error, phase, operation)))
  console.error('Hosted bootstrap failed at', phase, 'Do not retry or reset.')
  process.exitCode = 1
} finally {
  await db.end()
}
