import assert from 'node:assert/strict'
import { getTableColumns } from 'drizzle-orm'
import * as schema from '../packages/db/dist/schema.js'

const digest = 'e3736b4defb1f7a7f338034c77b166d070fd3594f737790c1c356a5a95d5eba6'
const pins = [
  '4314e515446eef1cb5a1728456c382310ca844dde80dfa44facd6e05177cbcd1',
  '111e00040f3773f90d08c20a47c07a2da5cbadbbedcfcb1a6f4286f3a53bf14f',
  '3d96a42420a4fecd6d2748a93b99eca751c05b2a0fac17065745655b3d956fbe',
  '6c6ab906c5c70baa2f2e55cb8e56f52a82140638aa727114915a43886bb9f441',
  '33f1964decf0c4185f3fc7b6c9f3ae28c5eb681890517e111a9fcb1132470efa',
  'f67a5ebdc36626f3fc6361a701e9c3b99de44d7c544101ec2c59ca97c3cfd2d4',
].map((hash,i) => ({version:String(1790000000000+i), digest:hash}))
const columns = ['twiggy_migrations.version','twiggy_migrations.digest','twiggy_migrations.applied_at',
  ...Object.entries(schema).flatMap(([table,model]) =>
    Object.keys(getTableColumns(model)).map(key => table + '.' + key))].sort()

const expected = {
  db: 'twiggy_genie', login: 'twiggy_genie_owner', session_matches: true,
  database_owner: true, public_schema: true, postgres_18: true, non_superuser: true,
  runtime_absent: true, other_states_visible: true, other_clients_idle: true,
  no_other_transactions: true,
}

export async function checkIdentity(c, progress, requireReadOnly = false) {
  progress('identity')
  const {rows} = await c.query(`WITH others AS (
    SELECT state,xact_start FROM pg_catalog.pg_stat_activity WHERE datname=current_database()
      AND pid<>pg_backend_pid() AND backend_type='client backend')
    SELECT current_database() AS db, current_user AS login,
    current_user=session_user AS session_matches,
    pg_get_userbyid(datdba)=current_user AS database_owner,
    current_schema()='public' AS public_schema,
    current_setting('server_version_num')::int/10000=18 AS postgres_18,
    current_setting('is_superuser')='off' AS non_superuser,
    NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname='twiggy_runtime') AS runtime_absent,
    NOT EXISTS (SELECT FROM others WHERE state IS NULL) AS other_states_visible,
    NOT EXISTS (SELECT FROM others WHERE state<>'idle') AS other_clients_idle,
    NOT EXISTS (SELECT FROM others WHERE xact_start IS NOT NULL) AS no_other_transactions,
    current_setting('transaction_read_only')='on' AS read_only
    FROM pg_catalog.pg_database WHERE datname=current_database()`)
  // Only emit fixed predicate labels, never actual values or unexpected result keys.
  const failed = []
  const activity = []
  if (rows.length !== 1 || !rows[0]) failed.push('identity_row_count')
  else {
    const row = rows[0]
    if (Object.keys(row).length !== Object.keys(expected).length + 1) failed.push('result_shape')
    for (const [key, value] of Object.entries({...expected, read_only:true})) {
      if (typeof row[key] !== typeof value) failed.push(key + '_type')
      else if ((key !== 'read_only' || requireReadOnly) && row[key] !== value) {
        // Only an enforced read-only snapshot may treat unrelated sessions as advisory.
        if (requireReadOnly && row.read_only === true &&
          ['other_states_visible','other_clients_idle','no_other_transactions'].includes(key)) activity.push(key)
        else failed.push(key)
      }
    }
  }
  if (activity.length) progress('identity', undefined, activity)
  if (failed.length) {
    progress('identity', failed)
    assert.fail('Identity verification failed')
  }
}

async function inspect(c, progress, requireReadOnly = false) {
  await checkIdentity(c, progress, requireReadOnly)
  progress('schema')
  const {rows} = await c.query(`SELECT c.relname||'.'||a.attname AS field,
    c.relkind='r' AND pg_get_userbyid(c.relowner)=current_user AND NOT c.relrowsecurity
    AND has_table_privilege(c.oid,'SELECT') AND has_table_privilege(c.oid,'INSERT') AS ok
    FROM pg_class c LEFT JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
    WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p','v','m','f','S')`)
  assert(rows.every(r=>r.ok))
  assert.deepEqual(rows.map(r=>r.field).sort(),columns)
  const {rows:[constraints]} = await c.query(`SELECT
    bool_and(convalidated AND conenforced) AND count(*) FILTER(WHERE contype='p')=4
    AND count(*) FILTER(WHERE contype='c')=33
    AND count(*) FILTER(WHERE contype='u')=2
    AND bool_or(contype='f' AND conrelid='public.dishes'::regclass
      AND confrelid='public.restaurants'::regclass) AS ok
    FROM pg_constraint WHERE conrelid IN ('public.twiggy_migrations'::regclass,
    'public.restaurants'::regclass,'public.dishes'::regclass,'public.seed_runs'::regclass)`)
  assert(constraints.ok)
  progress('migration-history')
  assert.deepEqual((await c.query('SELECT version,digest FROM public.twiggy_migrations ORDER BY version')).rows,pins)
}

async function totals(c,progress) {
  progress('counts-and-relationships')
  const {rows:[row]} = await c.query(`SELECT
    (SELECT count(*)=120 AND count(DISTINCT id)=120 FROM public.restaurants)
    AND (SELECT count(*)=3000 AND count(DISTINCT id)=3000 FROM public.dishes)
    AND (SELECT count(*)=1 AND bool_and(source_digest=$1 AND counts='{"restaurants":120,"dishes":3000}'::jsonb) FROM public.seed_runs)
    AND NOT EXISTS(SELECT FROM public.dishes d LEFT JOIN public.restaurants r ON r.id=d.restaurant_id WHERE r.id IS NULL)
    AND NOT EXISTS(SELECT FROM public.restaurants r LEFT JOIN public.dishes d ON d.restaurant_id=r.id GROUP BY r.id HAVING count(d.id)<>25) AS ok`,[digest])
  assert(row.ok)
}

export { digest, pins, inspect, totals }
