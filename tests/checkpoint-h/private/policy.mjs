import { createHmac, createHash, randomUUID, timingSafeEqual } from 'node:crypto'
export const project = 'twiggy-h-iso-b73162'
export const dbName = 'h_b73162',
  role = 'h_runtime_b73162'
export const sha = (v) => createHash('sha256').update(v).digest('hex')
export function demand(ok) {
  if (!ok) throw Error('isolated policy refused')
}
export function database(host, password, pin) {
  demand(
    typeof host === 'string' &&
      /^ep-[a-z0-9-]+-pooler\.(?:[a-z0-9-]+\.)?ap-southeast-1\.aws\.neon\.tech$/.test(host) &&
      sha(host) === pin,
  )
  demand(/^[a-f0-9]{64}$/.test(password ?? ''))
  return {
    host,
    port: 5432,
    password,
    user: role,
    database: dbName,
    ssl: { rejectUnauthorized: true, servername: host },
    enableChannelBinding: true,
    connectionTimeoutMillis: 4500,
    query_timeout: 10000,
    idleTimeoutMillis: 4000,
    max: 2,
    min: 0,
    allowExitOnIdle: true,
  }
}
export function originFor(env) {
  demand(env.VERCEL_ENV === 'preview')
  demand(/^twiggy-h-iso-b73162-[a-z0-9]+-[a-z0-9-]+\.vercel\.app$/.test(env.VERCEL_URL ?? ''))
  demand(
    !Object.keys(env).some(
      (k) =>
        /^(?:DATABASE|PG|POSTGRES|NEON|GROQ|OPENAI|INFERENCE_|OLLAMA|TWIGGY|QUOTE_KEY|INTERNAL_MCP|CHAT_ENABLED|EVAL_ENABLED|PUBLIC_ORIGIN|MODEL_ID|AI_GATEWAY)/i.test(
          k,
        ) && env[k],
    ),
  )
  return 'https://' + env.VERCEL_URL
}
export const schedule = [
  ['a', 'GET', '/health/live'],
  ['a', 'POST', '/api/signup'],
  ['a', 'POST', '/api/signup'],
  ['a', 'POST', '/api/mcp-token'],
  ['a', 'POST', '/api/cart/items'],
  ['a', 'POST', '/api/chat', 5],
  ['a', 'POST', '/api/chat', 4],
  ['a', 'POST', '/api/chat', 5],
  ['b', 'POST', '/api/chat', 5],
  ['a', 'GET', '/api/workspace'],
  ['a', 'POST', '/api/chat'],
  ['a', 'POST', '/api/chat'],
  ['b', 'GET', 'order'],
  ['a', 'GET', 'stream'],
  ['a', 'GET', 'order'],
  ['b', 'GET', 'order'],
  ['b', 'GET', 'stream'],
  ['b', 'POST', '/mcp'],
  ['b', 'POST', '/mcp'],
  ['a', 'GET', '/api/cart'],
  ['a', 'GET', '/api/cart'],
  ['a', 'POST', '/fixture'],
  ['b', 'POST', '/fixture'],
  ['a', 'POST', '/fixture'],
  ['a', 'POST', '/fixture'],
  ['a', 'POST', '/fixture'],
  ['b', 'GET', '/api/cart'],
  ['b', 'POST', '/mcp'],
  ['a', 'POST', '/api/logout'],
  ['b', 'GET', '/mcp'],
  ['a', 'POST', '/api/logout'],
  ['a', 'POST', '/api/signup'],
  ['a', 'POST', '/api/signup'],
]
export function route(i, child, id) {
  demand(Number.isInteger(i) && i >= 0 && i < schedule.length)
  const [target, method, path, n = 0] = schedule[i]
  demand(Number.isInteger(child) && child >= 0 && child <= n)
  if (child) return ['a', child === 3 ? 'GET' : 'POST', '/mcp']
  if (path === 'order' || path === 'stream') {
    demand(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id))
    return [target, method, '/api/orders/' + id + (path === 'stream' ? '/events' : '')]
  }
  return [target, method, path]
}
const signature = (key, fields) => createHmac('sha256', key).update(JSON.stringify(fields)).digest()
function binding(origin, method, path, headers, body) {
  const h = new Headers(headers)
  return [
    origin,
    method,
    path,
    ...['authorization', 'cookie', 'x-csrf-token', 'last-event-id'].map((k) => h.get(k) || ''),
    sha(body),
  ]
}
export function stamp(key, origin, i, child, method, path, headers, body, now = Date.now()) {
  const t = [i, child, now, randomUUID()]
  return [
    ...t,
    signature(key, [...t, ...binding(origin, method, path, headers, body)]).toString('hex'),
  ].join(':')
}
export function verify(key, origin, target, method, path, headers, body, now = Date.now()) {
  const h = new Headers(headers)
  demand(h.get('host') === new URL(origin).host)
  const ticket = h.get('x-h-ticket') ?? ''
  demand(/^\d{1,2}:\d:\d{13}:[a-f0-9-]{36}:[a-f0-9]{64}$/.test(ticket))
  const [s, c, t, nonce, mac] = ticket.split(':'),
    i = Number(s),
    child = Number(c)
  const [dst, m, p] = route(i, child, path.split('/')[3])
  demand(dst === target && method === m && path === p && Math.abs(now - Number(t)) < 30000)
  demand(
    timingSafeEqual(
      Buffer.from(mac, 'hex'),
      signature(key, [i, child, Number(t), nonce, ...binding(origin, m, p, h, body)]),
    ),
  )
  return { i, child }
}
export function childRequest(origin, input, init, ctx, key, bypass) {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  demand(url === origin + '/mcp' && ctx && init?.redirect === 'error')
  const next = ctx.child + 1
  const [, method, path] = route(ctx.i, next)
  const headers = new Headers(init.headers)
  demand(
    (init.method ?? 'GET') === method &&
      !headers.has('cookie') &&
      headers.get('authorization')?.startsWith('Bearer '),
  )
  demand(typeof (init.body ?? '') === 'string' && bypass)
  headers.set('x-h-ticket', stamp(key, origin, ctx.i, next, method, path, headers, init.body ?? ''))
  headers.set('x-vercel-protection-bypass', bypass)
  ctx.child = next
  return [url, { ...init, redirect: 'error', headers }]
}
