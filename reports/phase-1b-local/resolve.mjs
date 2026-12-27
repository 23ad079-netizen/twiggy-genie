// Audit only: resolve missing external modules against unmodified Phase 1 packages.
import {registerHooks} from 'node:module'
const parentURL=new URL('../../probes/phase-1/package.json',import.meta.url).href
registerHooks({resolve(id,context,next){
 if(id==='@twiggy/contracts')return next(new URL('../../packages/contracts/src/index.ts',import.meta.url).href,context)
 if(/^(zod|vite|vitest|@modelcontextprotocol\/|ajv\/)/.test(id))return next(id,{...context,parentURL})
 return next(id,context)
}})
