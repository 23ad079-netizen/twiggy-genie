import {readFileSync} from 'node:fs'
import {migrate,migrations} from '../../../packages/db/migrate.ts'
import {dbName,role,demand} from './policy.mjs'
const read=f=>readFileSync(f,'utf8')
export async function inspect(db){
  const result = await db.query(
    "select current_database()=$1 and current_user=session_user and current_user='h_b73162_owner' and current_setting('server_version_num')::int/10000=18 and exists(select 1 from pg_database d join pg_roles r on d.datdba=r.oid where d.datname=current_database() and r.rolname=current_user and r.rolcanlogin and r.rolcreaterole) and has_schema_privilege(current_user,'public','CREATE') and has_database_privilege(current_user,current_database(),'CREATE') and not exists(select 1 from pg_tables where schemaname='public' and tableowner<>current_user) and not exists(select 1 from pg_roles where rolname=$2) as ok",
    [dbName, role],
  )
  demand(result.rows[0].ok)

}
export async function prepare(db,pass,mark,mode){
  demand(['clean','resume'].includes(mode))
  mark('identity')
  await inspect(db)
  const tables=(await db.query("select tablename from pg_tables where schemaname='public' order by tablename")).rows.map(r=>r.tablename)
  if(mode==='clean'){
    demand(!tables.length)
    mark('schema')
    demand(await migrate({connect: async()=>({query:db.query.bind(db),release(){}})})===6)
  }
  mark('six hashes and empty state')
  const rows=(await db.query('select version,digest from twiggy_migrations order by version')).rows
  demand(rows.length===6&&rows.every((r,i)=>+r.version===migrations[i].folderMillis&&r.digest===migrations[i].hash))
  const list=(await db.query("select tablename from pg_tables where schemaname='public' order by tablename")).rows.map(r=>r.tablename)
  demand(list.length===20&&list.includes('twiggy_migrations')&&!list.includes('h_slots'))
  for(const name of list){
    demand(/^[a-z_]+$/.test(name))
    if(name!=='twiggy_migrations') demand((await db.query('select 1 from public.'+name+' limit 1')).rowCount===0)
  }
  mark('role')
  try{
  const grants = (
    read('scripts/runtime-grants.sql') +
    '\n' +
    read('scripts/runtime-agent-grants.sql').split('-- BEGIN DELTA')[1]
  )
    .replaceAll('BEGIN;', '')
    .replaceAll('COMMIT;', '')
    .replaceAll('twiggy_genie', dbName)
    .replaceAll('twiggy_runtime', role)
  await db.query('BEGIN')
  await db.query('CREATE ROLE ' + role + ' NOLOGIN NOINHERIT')
  await db.query("select set_config('h.once',$1,true)", [pass])
  await db.query(
    "DO $$ BEGIN EXECUTE format('ALTER ROLE " +
      role +
      " PASSWORD %L',current_setting('h.once')); END $$",
  )
  mark('grants')
  await db.query(grants)
  await db.query(
    'CREATE TABLE h_slots(slot integer,hop integer,at timestamptz default clock_timestamp(),primary key(slot,hop)); GRANT INSERT(slot,hop) ON h_slots TO ' +
      role,
  )
  mark('fixture rows')
  await db.query(
    "INSERT INTO restaurants (id, name, city, cuisine, description_raw, lat, lng, rating, opens, closes, is_open, price_band) VALUES ('R001','Synthetic Kitchen','Bengaluru','South Indian','Synthetic only',13.04221,77.61355,4.7,'10:00','23:00',true,2); INSERT INTO dishes (id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens, price, prep_minutes, rating) VALUES ('D0001','R001','Fixture Dosa','veg',false,2,'{}',34300,10,4.1)",
  )
  mark('login and attributes')
  await db.query('ALTER ROLE ' + role + ' LOGIN')
  demand(
    (
      await db.query(
        'select rolcanlogin and not (rolinherit or rolcreatedb or rolcreaterole or rolsuper or rolreplication or rolbypassrls) and not exists(select from pg_auth_members where member=r.oid) as safe from pg_roles r where rolname=$1',
        [role],
      )
    ).rows[0].safe,
  )
  await db.query('COMMIT')

  }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}
}
export async function checkPool(pool){
  try {
    const r = await pool.query(
      "select current_database()=$1 and current_user=$2 and current_user=session_user and not has_table_privilege(current_user,'restaurants','delete') and not has_schema_privilege(current_user,'public','create') as ok",
      [dbName, role],
    )
    demand(r.rows[0].ok)
  } finally {
    await pool.end()
  }

}
