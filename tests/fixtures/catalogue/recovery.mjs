// Local-only disposable PostgreSQL 18 test. No Neon URLs or project cluster.
import { randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync, realpathSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import assert from 'node:assert/strict'
import pg from 'pg'
import { recover } from '../../../scripts/hosted-seed-recovery.mjs'
import { checkRepeat } from '../../../scripts/hosted-repeat.mjs'
import { safeFailure } from '../../../scripts/hosted-error.mjs'
import { migrate } from '../../../packages/db/dist/migrate.js'
import { seed } from '../../../packages/db/dist/seed.js'
import { neonOptions } from '../../../packages/db/neon.mjs'

assert(!Object.keys(process.env).some(k=>/^(PG|NEON_|TWIGGY_SEED_RECOVERY)/i.test(k)))
const root=realpathSync('.twiggy')
assert.equal(root.toLowerCase(),resolve('.twiggy').toLowerCase())
const temp=mkdtempSync(join(root,'recovery-'))
const path=name=>join(temp,name)
const run=(file,args)=>{status.operation=file;return execFileSync(file,args,{stdio:'ignore',windowsHide:true,timeout:60000})}
const password=randomBytes(32).toString('hex')
let started=false, admin, db, wrong, status={}
const check=async(pool,operation)=>{
  status={}
  await assert.rejects(recover(pool,status),e=>e.code==='ERR_ASSERTION' && status.operation===operation)
}
try {
  writeFileSync(path('pw'),password+'\n')
  run('initdb.exe',['-D',path('data'),'-U','local_admin','--auth=scram-sha-256','--pwfile='+path('pw'),'--encoding=UTF8','--locale=C'])
  writeFileSync(path('local.cnf'),'[req]\ndistinguished_name=dn\n[dn]\n')
  run(join(process.env.ProgramFiles,'Git','usr','bin','openssl.exe'),['req','-config',path('local.cnf'),'-newkey','rsa:2048','-nodes','-x509','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1,DNS:localhost','-keyout',path('data/server.key'),'-out',path('data/server.crt')])
  run('pg_ctl.exe',['-D',path('data'),'-l',path('log'),'-o','-h 127.0.0.1 -p 45439 -c ssl=on -c timezone=GMT','-w','start'])
  started=true
  const cfg={host:'127.0.0.1',port:45439,user:'local_admin',password,database:'postgres',max:1,
    ssl:{ca:readFileSync(path('data/server.crt')),rejectUnauthorized:true,servername:'localhost'},
    enableChannelBinding:true,query_timeout:12000,connectionTimeoutMillis:5000}
  admin=new pg.Pool(cfg)
  assert.equal(resolve((await admin.query('SHOW data_directory')).rows[0].data_directory).toLowerCase(),path('data').toLowerCase())
  await admin.query("CREATE ROLE twiggy_genie_owner LOGIN PASSWORD '"+password+"'")
  await admin.query('CREATE DATABASE twiggy_genie OWNER twiggy_genie_owner')
  wrong=new pg.Pool({...cfg,database:'twiggy_genie'})
  await check(wrong,'identity')
  await wrong.end()
  wrong=new pg.Pool({...cfg,user:'twiggy_genie_owner'})
  await check(wrong,'identity')
  console.log('PASS wrong login and database')
  const host='ep-test.ap-southeast-1.aws.neon.tech'
  for(const target of ['ep-other.ap-southeast-1.aws.neon.tech',host.replace('.','-pooler.')]){
    assert.throws(()=>neonOptions({NEON_DIRECT_HOST:host,NEON_DIRECT_URL:'postgresql://twiggy_genie_owner:dummy@'+target+'/twiggy_genie'},true))
  }
  console.log('PASS wrong and pooled endpoint')
  db=new pg.Pool({...cfg,user:'twiggy_genie_owner',database:'twiggy_genie'})
  const q=async(sql,params)=>(await db.query(sql,params)).rows
  assert.equal(await migrate(db),6) // empty local fixture setup only
  const history=()=>q('SELECT * FROM twiggy_migrations ORDER BY version')
  const pins=await history()
  if(process.argv[2]==='repeat-only'){
    await assert.rejects(checkRepeat(db,status),{code:'ERR_ASSERTION'})
    assert.equal(status.operation,'read-history')
    assert.equal((await seed(db)).status,'imported')
    await checkRepeat(db,status)
    assert.equal(status.phase,'independent')
    assert.equal(status.operation,'rollback')
    assert.deepEqual(await history(),pins)
    console.log('PASS empty rejected, normal fixture import, read-only unchanged and fresh full check, six versions and hashes unchanged')
    await q("UPDATE dishes SET price=price+1 WHERE id='D0001'")
    await assert.rejects(checkRepeat(db,status),{code:'ERR_ASSERTION'})
    assert.equal(status.operation,'compare-dishes')
    console.log('PASS catalogue drift rejected')
  } else {
  await q("UPDATE twiggy_migrations SET digest='wrong' WHERE version=1790000000000")
  await check(db,'migration-history')
  await q("UPDATE twiggy_migrations SET digest=$1 WHERE version=1790000000000",[pins[0].digest])
  await q("INSERT INTO seed_runs(source_digest,counts,imported_at) VALUES(repeat('0',64),'{}',now())")
  await check(db,'empty-catalogue')
  await q('DELETE FROM seed_runs')
  console.log('PASS history drift and partial state rejected')
  await q(`CREATE FUNCTION injected() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN IF NEW.id='D1501' THEN RAISE EXCEPTION 'PRIVATE TEST DATA' USING ERRCODE='23514'; END IF; RETURN NEW; END $$;
    CREATE TRIGGER injected BEFORE INSERT ON dishes FOR EACH ROW EXECUTE FUNCTION injected()`)
  status={}
  await assert.rejects(recover(db,status),e=>{
    const diag=safeFailure(e,status.phase,status.operation)
    console.log(JSON.stringify(diag))
    return diag.sqlstate==='23514' && diag.operation==='insert-dishes-7' && !JSON.stringify(diag).includes('PRIVATE')
  })
  assert.equal((await q('SELECT (SELECT count(*) FROM seed_runs)+(SELECT count(*) FROM restaurants)+(SELECT count(*) FROM dishes) AS n'))[0].n,'0')
  await q('DROP TRIGGER injected ON dishes')
  console.log('PASS injected failure rolled back all three tables, redaction')
  status={}
  await recover(db,status)
  assert.equal(status.operation,'finish-read-only')
  console.log('PASS TLS seed-only, full comparison before commit and fresh connection after commit, 120/3000/1, no duplicates or orphans')
  await check(db,'empty-catalogue')
  assert.deepEqual(await history(),pins)
  const repeat=await seed(db)
  assert.equal(repeat.status,'unchanged')
  console.log('PASS second recovery rejected, history unchanged, ordinary seed unchanged',repeat.source_digest)
  }
} catch(e) {
  console.error(e.status,e.code,safeFailure(e,status.phase,status.operation), e.stack?.split('\n').find(l=>l.includes('recovery.mjs:') && l.trim().startsWith('at ')))
  process.exitCode=1
} finally {
  await Promise.all([db?.end(),wrong?.end(),admin?.end()])
  if(started)run('pg_ctl.exe',['-D',path('data'),'-m','fast','-w','stop'])
  assert.equal(dirname(realpathSync(temp)),root)
  assert(temp.startsWith(join(root,'recovery-')))
  rmSync(temp,{recursive:true,force:true,maxRetries:3})
}
