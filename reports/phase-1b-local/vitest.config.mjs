import {createRequire} from 'node:module'
const req=createRequire(new URL('../../probes/phase-1/package.json',import.meta.url))
export default {envDir:false,cacheDir:'reports/phase-1b-local/.cache',resolve:{alias:Object.fromEntries(['zod','@modelcontextprotocol/client','@modelcontextprotocol/server','ajv/dist/2020.js'].map(id=>[id,req.resolve(id)]))},test:{include:['tests/**/*.test.ts'],isolate:true}}
