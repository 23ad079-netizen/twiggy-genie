import { readFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const root = 'apps/web/dist/'
const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((x) => x.isFile())
assert(files.some((x) => x.name.endsWith('.js')))
assert(readFileSync(`${root}index.html`, 'utf8').includes('.js'))
const forbidden =
  /NEON_DIRECT_HOST|TWIGGY_HOSTED|NEON_POOL_URL|NEON_DIRECT_URL|QUOTE_KEY|GROQ_API_KEY|DATABASE_URL|postgres(?:ql)?:\/\/|drizzle-orm|twiggy-private-canary|apps[/\\]server|pg-pool|@twiggy\/server/i
assert(forbidden.test('twiggy-private-canary'))
for (const file of files)
  assert(!forbidden.test(readFileSync(`${file.parentPath}/${file.name}`, 'utf8')), file.name)
console.log('Bundle scan passed', files.length, 'files')
