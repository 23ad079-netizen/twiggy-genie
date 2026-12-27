import assert from 'node:assert/strict'
import { checkIdentity } from '../../../scripts/hosted-catalogue-checks.mjs'
import { checkRepeat } from '../../../scripts/hosted-repeat.mjs'
import { safeFailure } from '../../../scripts/hosted-error.mjs'
import { neonOptions } from '../../../packages/db/neon.mjs'

const good = {db:'twiggy_genie',login:'twiggy_genie_owner',session_matches:true,
  database_owner:true,public_schema:true,postgres_18:true,non_superuser:true,runtime_absent:true,
  other_states_visible:true,other_clients_idle:true,no_other_transactions:true,read_only:true}
const mock = rows => ({query:async()=>({rows})})
async function reject(rows, expected) {
  let failed
  await assert.rejects(checkIdentity(mock(rows), (_, labels)=>{failed=labels}, true),{code:'ERR_ASSERTION'})
  assert.deepEqual(failed,expected)
}
await checkIdentity(mock([good]),()=>{},true)
await checkIdentity(mock([{...good,read_only:false}]),()=>{})
for (const key of Object.keys(good)) {
  if (['other_states_visible','other_clients_idle','no_other_transactions'].includes(key)) {
    const busy=mock([{...good,[key]:false}])
    let activity
    await checkIdentity(busy,(_,__,labels)=>{activity=labels},true)
    assert.deepEqual(activity,[key])
    await assert.rejects(checkIdentity(busy,()=>{}),{code:'ERR_ASSERTION'})
  } else await reject([{...good,[key]:good[key]===true ? false : 'PRIVATE'}],[key])
  await reject([{...good,[key]:good[key]===true ? 't' : null}],[key+'_type'])
}
await reject([],['identity_row_count'])
await reject([good,good],['identity_row_count'])
await reject([{...good,PRIVATE:true}],['result_shape'])
const status={}
let closed=false
const client={
  connection:{stream:{encrypted:true,authorized:true}},
  async query(sql){
    if(sql.startsWith('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY') || sql.startsWith('SET LOCAL')) return
    assert(sql.startsWith('WITH others'))
    return {rows:[{...good,login:'PRIVATE',other_clients_idle:false,no_other_transactions:false}]}
  },
  release(discard){closed=discard},
}
await assert.rejects(checkRepeat({connect:async()=>client},status),error=>{
  const output={...safeFailure(error,status.phase,status.operation),failed:status.failed}
  assert.deepEqual(output,{phase:'repeat',operation:'identity',reason:'verification mismatch',
    failed:['login']})
  assert.deepEqual(status.activity,['other_clients_idle','no_other_transactions'])
  assert(!JSON.stringify(output).includes('PRIVATE'))
  return true
})
assert(closed)
console.log('PASS mandatory predicates, types, shape, advisory sessions, strict recovery checks, redaction and disconnect')
const host='ep-test.ap-southeast-1.aws.neon.tech'
const url='postgresql://twiggy_genie_owner:PRIVATE@'+host+'/twiggy_genie?sslmode=require&channel_binding=require'
const parse=(raw,target=host)=>neonOptions({NEON_DIRECT_HOST:target,NEON_DIRECT_URL:raw},true)
assert.deepEqual(parse(url).ssl,{rejectUnauthorized:true,servername:host})
for(const [raw,reason,target] of [
  [url,'bare direct',url], ['psql '+url,'command text'], [url.replace('ep-test','ep-other'),'differs'],
  [url.replace('ep-test','ep-test-pooler'),'pooled'], [url.replace('owner','other'),'role'],
  [url.replace('/twiggy_genie?','/wrong?'),'database'], [url.replace('PRIVATE','%XX'),'percent encoding'],
  [url+'&secret=PRIVATE','unsupported'], [url+'&sslmode=disable','duplicate'],
  [url.replace('require','disable'),'sslmode'],[url.replace('binding=require','binding=disable'),'channel_binding']
]) {
  assert.throws(()=>parse(raw,target),e=>{
    const report=safeFailure(e,'configuration','endpoint-options')
    assert(report.reason.includes(reason))
    assert(!/PRIVATE|neon\.tech|postgresql:\/\//.test(JSON.stringify(report)))
    return true
  })
}
console.log('PASS direct TLS settings and 11 sanitized input validation failures')
