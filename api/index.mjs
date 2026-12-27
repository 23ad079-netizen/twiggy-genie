import {application,settings} from '../apps/server/dist/app.js'
import {hostedPool} from '../packages/db/neon.mjs'

// One bounded pool per warm invocation environment. Never migrate at startup.
let app
export default function handler(req,res){
 if(!app){
 try{
 const env={...process.env,NODE_ENV:'production'}
 if(env.NEON_DIRECT_URL||env.TWIGGY_BOOTSTRAP||env.TWIGGY_HOSTED!=='enabled')throw Error()
 settings(env)
 app=application(hostedPool(env),env)
 }catch{
 res.writeHead(503,{'content-type':'application/json','cache-control':'no-store'})
 res.end('{"error":"HOSTED_DISABLED"}')
 return
 }
 }
 return app(req,res)
}
