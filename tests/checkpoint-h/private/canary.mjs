import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import {
  database,
  originFor,
  route,
  stamp,
  verify,
  childRequest,
  schedule,
  sha,
  project,
} from './policy.mjs'
const key = randomBytes(32),
  pass = key.toString('hex')
const host = project + '-aaaa-example.vercel.app',
  env = { VERCEL_ENV: 'preview', VERCEL_URL: host }
const db = 'ep-canary-pooler.c-1.ap-southeast-1.aws.neon.tech',
  pin = sha(db)
const origin = originFor(env),
  headers = { host }
const path = '/api/chat'
const sig = stamp(key, origin, 5, 0, 'POST', path, headers, '{}')
const auth = { host, 'x-h-ticket': sig }
let rejected = 0
function deny(fn) {
  assert.throws(fn, /isolated policy refused/)
  rejected++
}
assert.equal(database(db, pass, pin).ssl.rejectUnauthorized, true)
for (const v of [
  db + '.invalid',
  'other.invalid',
  db.replace('canary', 'wrong'),
  db + '/other',
  '127.0.0.1',
  'user@' + db,
  db + ':5444',
])
  deny(() => database(v, pass, pin))
for (const v of [
  { VERCEL_ENV: 'production' },
  { VERCEL_URL: 'blocked.invalid' },
  ...[
    'GROQ_API_KEY',
    'NEON_POOL_URL',
    'DATABASE_URL',
    'PGHOST',
    'OPENAI_API_KEY',
    'QUOTE_KEY',
    'PUBLIC_ORIGIN',
    'INTERNAL_MCP_URL',
    'OLLAMA_BASE_URL',
  ].map((k) => ({ [k]: 'canary' })),
])
  deny(() => originFor({ ...env, ...v }))
const run = (h = auth, b = '{}', p = path, m = 'POST', t = 'a', now) =>
  verify(key, origin, t, m, p, h, b, now)
assert.equal(run().i, 5)
for (const h of [
  headers,
  { ...auth, host: 'alias.invalid' },
  { ...auth, cookie: 'wrong' },
  { ...auth, 'x-h-ticket': sig.replace(/^5:/, '6:') },
  { ...auth, authorization: 'Bearer changed' },
])
  deny(() => run(h))
deny(() => run(auth, 'bad'))
deny(() => run(auth, '{}', '/api/chat?fault=1'))
deny(() => run(auth, '{}', path, 'GET'))
deny(() => run(auth, '{}', path, 'POST', 'b'))
deny(() => run(auth, '{}', path, 'POST', 'a', Date.now() + 31000))
const init = {
  method: 'POST',
  headers: { authorization: 'Bearer canary' },
  redirect: 'error',
  body: '{}',
}
const child = (url, opt = init, ctx = { i: 5, child: 0 }) =>
  childRequest(origin, url, opt, ctx, key, 'fake')
for (const v of [
  'https://inference.invalid/',
  'https://other.invalid/mcp',
  origin + '/mcp?url=other',
  origin + '/api/cart',
  origin + '/mcp#x',
  origin + '/mcp/',
])
  deny(() => child(v))
deny(() => child(origin + '/mcp', { ...init, redirect: 'follow' }))
deny(() => child(origin + '/mcp', { ...init, headers: { ...init.headers, cookie: 'test' } }))
deny(() => child(origin + '/mcp', init, { i: 5, child: 5 }))
assert.equal(child(origin + '/mcp')[0], origin + '/mcp')
let units = 1
for (let i = 0; i < schedule.length; i++)
  for (let child = 0; child <= (schedule[i][3] ?? 0); child++) {
    const [target, method, p] = route(i, child, '00000000-0000-0000-0000-000000000000')
    const token = stamp(key, origin, i, child, method, p, headers, '')
    assert.deepEqual(verify(key, origin, target, method, p, { host, 'x-h-ticket': token }, ''), {
      i,
      child,
    })
    units++
  }
assert.equal(units, 53)
console.log(
  'PASS offline destination and authentication denials',
  rejected,
  'signed slots',
  units - 1,
  'total',
  units,
)
