import {buildWeb} from '../../scripts/web.mjs'
import {resolve} from 'node:path'
await buildWeb({'@twiggy/contracts':resolve('packages/contracts/dist/index.js'),zod:resolve('probes/phase-1/node_modules/zod/index.js')})
