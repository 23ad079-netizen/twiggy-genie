import { once } from 'node:events'
import { fork } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'
import express from 'express'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { application, errors, settings } from '../../apps/server/dist/app.js'
import { bearer, internalGrant } from '../../apps/server/dist/auth/grants.js'
import { digest } from '../../apps/server/dist/auth/credentials.js'
import { restrictions } from '../../apps/server/dist/profiles.js'
import { transaction } from '../../packages/db/pool.ts'
import { migrate } from '../../packages/db/migrate.ts'
import { seed } from '../../packages/db/seed.ts'

const origin = 'http://127.0.0.1:3000'
const config = { NODE_ENV: 'test', PUBLIC_ORIGIN: origin }
const basic = { diet: 'veg', city: 'Bengaluru', allergens: ['peanut'], budget: 500 }
const profile = { ...basic, address: 'Unit 4', lat: 12.9, lng: 77.6 }
const password = randomBytes(20).toString('hex')
const email = 'someone@example.org'
const login = { email, password }
const signup = { ...login, profile }
const auth = (token) => ({ authorization: `Bearer ${token}` })
const diets = ['veg', 'jain', 'eggetarian', 'nonveg']
export async function exercise(action, db) {
  const logs = []
  const q = (sql, args = []) => transaction(db, async (c) => (await c.query(sql, args)).rows)
  const one = async (sql, args) => (await q(sql, args))[0]
  let passed = 0
  const ok = (label) => console.log('PASS', ++passed, label)
  const app = application(db, config, (x) => logs.push(x))
  app.get('/who', bearer(db), (_, res) => res.json(res.locals.principal))
  app.use(errors)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`
  let child
  async function call(
    path,
    status,
    body,
    headers = {},
    method = body === undefined ? 'GET' : 'POST',
    url = base,
  ) {
    const r = await fetch(url + path, {
      method,
      headers: {
        ...(path === '/api/eval/token' ? {} : { origin }),
        'Content-Type': 'application/json',
        ...headers,
      },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    })
    if (r.status !== status)
      console.log('Unexpected status', method, path, r.status, 'expected', status)
    assert.equal(r.status, status)
    assert.equal(r.headers.get('cache-control'), 'no-store')
    const data = status === 204 ? null : await r.json()
    if (status >= 400 && path !== '/health/ready') assert(data.error?.code && data.request_id)
    const cookie = r.headers.get('set-cookie') ?? ''
    const web = {
      cookie: cookie.split(';')[0],
      'x-csrf-token': r.headers.get('x-csrf-token') ?? '',
    }
    return { data, cookie, web, raw: web.cookie.split('=')[1] }
  }
  const who = (token, status = 200, url = base) =>
    call('/who', status, undefined, auth(token), 'GET', url)
  try {
    await migrate(db)
    await call('/health/ready', 503)
    await seed(db)
    assert.deepEqual((await call('/health/live', 200)).data, { live: true })
    assert.deepEqual((await call('/health/ready', 200)).data, { ready: true })
    ok('minimal live and seed-aware readiness')
    if (action === 'token') {
      const mint = (data, status = 200) => call('/api/eval/token', status, data)
      for (const diet of diets) {
        const p = { ...basic, diet }
        const { data } = await mint(p)
        assert.deepEqual(Object.keys(data), ['token'])
        const { user, purpose } = (await who(data.token)).data
        assert.equal(purpose, 'EVAL')
        const stored = await one(
          'SELECT diet,city,allergens,budget,location_source FROM profiles WHERE user_id=$1',
          [user],
        )
        assert.deepEqual(stored, { ...p, budget: 50000, location_source: 'CENTROID' })
        ok(`token-only 200 and persisted ${diet}`)
      }
      const [a, b] = await Promise.all([mint(basic), mint(basic)])
      const t = a.data.token
      assert(t !== b.data.token)
      const owner = (await who(t)).data.user
      assert(owner !== (await who(b.data.token)).data.user)
      await call('/api/profile', 401, undefined, { cookie: `twiggy_local=${t}` })
      ok('concurrent identical mint isolation and WEB rejection')
      const uncommon = (
        await mint({ ...basic, city: 'Outside', allergens: ['peanuts', 'Alien seed'] })
      ).data.token
      const u = (await who(uncommon)).data.user
      assert.deepEqual(
        await one('SELECT allergens,location_source,lat,lng FROM profiles WHERE user_id=$1', [u]),
        { allergens: ['peanut', 'Alien seed'], location_source: 'UNSERVED', lat: null, lng: null },
      )
      assert(restrictions(['Alien seed']).blocked)
      ok('unknown restrictions retained and unserved city has no invented pin')
      for (const bad of [
        {},
        { ...basic, diet: 'other' },
        { ...basic, city: '' },
        { ...basic, budget: -1 },
        { ...basic, budget: 0.001 },
        { ...basic, allergens: [1] },
        { ...basic, user_id: owner },
        { ...basic, audience: 'WEB' },
        '{',
      ])
        await mint(bad, 400)
      await mint({ ...basic, city: 'a'.repeat(66000) }, 413)
      ok('invalid profiles, forged fields, malformed and oversized JSON')
      await call('/who', 401)
      await call('/who', 401, undefined, { authorization: 'Basic invalid' })
      await who('bad', 401)
      await who('z'.repeat(43), 401)
      ok('missing malformed and unknown bearer')
      const totals =
        'SELECT (SELECT count(*) FROM users) u,(SELECT count(*) FROM profiles) p,(SELECT count(*) FROM grants) g'
      const before = await one(totals)
      await q(
        "CREATE FUNCTION reject_grant() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'forced'; END $$;CREATE TRIGGER fail_grant BEFORE INSERT ON grants FOR EACH ROW EXECUTE FUNCTION reject_grant()",
      )
      await mint(basic, 503)
      assert.deepEqual(await one(totals), before)
      await q('DROP TRIGGER fail_grant ON grants')
      ok('grant insert fault rolls back user, profile and grant')
      await harness(db, t, owner)
      ok('Phase 1 synthetic HTTP transport with real MCP identity')
      await q("UPDATE grants SET expires_at=created_at+interval '1 microsecond' WHERE digest=$1", [
        digest(t),
      ])
      await who(t, 401)
      await q('UPDATE grants SET revoked_at=clock_timestamp() WHERE digest=$1', [digest(uncommon)])
      await who(uncommon, 401)
      await q("UPDATE users SET state='DISABLED' WHERE id=$1", [
        (await who(b.data.token)).data.user,
      ])
      await who(b.data.token, 401)
      ok('expired revoked and disabled evaluator rejection')
      await q(
        "INSERT INTO rate_events(bucket_digest,operation,reserved_at,units,expires_at) SELECT bucket_digest,operation,clock_timestamp(),1,clock_timestamp()+interval '1 minute' FROM (SELECT DISTINCT bucket_digest,operation FROM rate_events WHERE operation='eval') b CROSS JOIN generate_series(1,240)",
      )
      await mint(basic, 429)
      ok('persistent evaluator abuse ceiling')
    } else {
      assert.throws(() => settings({ ...config, NODE_ENV: 'production' }))
      assert.throws(() => settings({ ...config, SESSION_TTL: '-1' }))
      await call('/api/signup', 400, { ...signup, password: 'short' })
      await call('/api/signup', 400, { ...signup, profile: { ...profile, address: ' ' } })
      await call('/api/signup', 400, { ...signup, profile: { ...profile, lat: 91 } })
      await call('/api/signup', 422, { ...signup, profile: { ...profile, city: 'Outside' } })
      await call('/api/signup', 403, signup, { origin: 'https://foreign.invalid' })
      ok('unsafe environment, signup validation and cross-origin rejection')
      const path = '/api/profile'
      const start = await call(
        '/api/signup',
        201,
        { ...signup, email: ' Someone@EXAMPLE.org ' },
        { cookie: 'twiggy_local=fixed' },
      )
      const user = start.data.user_id
      assert(
        start.raw !== 'fixed' &&
          start.cookie.includes('HttpOnly') &&
          start.cookie.includes('SameSite=Strict'),
      )
      const saved = await one('SELECT email,password_hash FROM users WHERE id=$1', [user])
      assert.equal(saved.email, email)
      assert(
        saved.password_hash.startsWith('$argon2id$') && !saved.password_hash.includes(password),
      )
      assert(
        (await one('SELECT digest FROM grants WHERE user_id=$1', [user])).digest.equals(
          digest(start.raw),
        ),
      )
      await call('/api/signup', 409, signup)
      await call('/api/login', 401, { email, password: 'wrong' })
      ok('normalized signup, Argon2id, session digest, duplicate and password denial')
      const a = await call('/api/login', 200, login, start.web)
      assert(a.raw !== start.raw && a.data.user_id === user)
      await call(path, 401, undefined, start.web)
      await who(a.raw, 401)
      const b = await call('/api/signup', 201, { ...signup, email: 'second@example.org' })
      const me = async (web) => (await call(path, 200, undefined, web)).data
      const patch = (p, status = 200, web = a.web) => call(path, status, p, web, 'PATCH')
      await patch({ revision: 0, diet: 'jain' }, 403, { cookie: a.web.cookie })
      await patch({ revision: 0, diet: 'jain' }, 403, {
        ...a.web,
        origin: 'https://foreign.invalid',
      })
      await patch({ revision: 0, user_id: b.data.user_id }, 400)
      await patch({ revision: 0, budget: -1 }, 400)
      await patch({ revision: 0, lat: 55 }, 400)
      await call(`${path}?user_id=${user}`, 400, undefined, b.web)
      ok('rotation, audience, CSRF, forged ownership, cross-origin and invalid edits')
      const insert = await one(
        "INSERT INTO carts(user_id,state,version,policy_revision,constraints) VALUES($1,'ACTIVE',0,0,'{}') RETURNING id",
        [user],
      )
      const quote = async () =>
        one(
          "INSERT INTO confirmations(user_id,cart_id,cart_version,profile_revision,policy_revision,snapshot,digest,stage,state,expires_at) VALUES($1,$2,0,0,0,'{}',$3,'FINAL','LIVE',clock_timestamp()+interval '5 minutes') RETURNING id",
          [user, insert.id, randomBytes(32)],
        )
      const pending = await quote()
      for (const [revision, diet] of diets.entries()) {
        const result = (
          await patch({
            revision,
            diet,
            address: 'New address',
            allergens: ['tree nuts', 'peanuts', 'unknown'],
            budget: 123.45,
          })
        ).data
        assert.equal(result.revision, revision + 1)
        assert.equal(result.diet, diet)
        assert.equal(result.address, 'New address')
        assert.deepEqual(result.allergens, ['tree_nut', 'peanut', 'unknown'])
      }
      assert.equal((await me(b.web)).revision, 0)
      assert.equal(
        (await one('SELECT state FROM confirmations WHERE id=$1', [pending.id])).state,
        'VOID',
      )
      await patch({ revision: 0, budget: 1 }, 409)
      ok(
        'four diets, aliases, unknown retention, address, stale revision, quote invalidation and isolation',
      )
      const edits = await Promise.all(
        [5, 6].map((budget) =>
          fetch(base + path, {
            method: 'PATCH',
            headers: { origin, ...a.web, 'Content-Type': 'application/json' },
            body: JSON.stringify({ revision: 4, budget }),
          }),
        ),
      )
      assert.deepEqual(edits.map((r) => r.status).sort(), [200, 409])
      const prior = await me(a.web)
      const next = await quote()
      const end = '/api/shopping-session/end'
      const payload = { confirmed: true, cart_id: insert.id, cart_version: 0 }
      await call(end, 400, { ...payload, confirmed: false }, a.web)
      await call(end, 409, payload, b.web)
      await call(end, 204, payload, a.web)
      assert.deepEqual(await me(a.web), prior)
      assert.equal(
        (await one('SELECT state FROM confirmations WHERE id=$1', [next.id])).state,
        'VOID',
      )
      assert.equal(
        (await one('SELECT state FROM carts WHERE id=$1', [insert.id])).state,
        'ABANDONED',
      )
      ok('one concurrent winner and explicit owned session end preserving profile')
      const changed = await patch({
        revision: prior.revision,
        city: 'Bengaluru',
        lat: 12.91,
        lng: 77.65,
      })
      assert.equal(changed.data.lat, 12.91)
      assert.equal(changed.data.lng, 77.65)
      await call('/api/mcp-token', 400, { audience: 'GENIE' }, a.web)
      await call('/api/logout', 403, {}, { cookie: b.web.cookie })
      ok('coordinate update and forged grant scope or missing logout CSRF denied')
      const grant = async (web) => (await call('/api/mcp-token', 200, {}, web)).data.token
      const host = await grant(a.web)
      assert.equal((await who(host)).data.purpose, 'HOST')
      const internal = await internalGrant(db, a.raw)
      assert.equal((await who(internal.token)).data.purpose, 'GENIE')
      assert(Date.parse(internal.expires_at) - Date.now() <= 301000)
      const database = (await one('SELECT current_database() db')).db
      child = fork(new URL('./worker.mjs', import.meta.url), [database], { silent: true })
      const [port] = await once(child, 'message', { signal: AbortSignal.timeout(20000) })
      const remote = `http://127.0.0.1:${port}`
      await who(host, 200, remote)
      await call('/api/logout', 204, {}, a.web)
      await who(host, 401, remote)
      await who(internal.token, 401)
      await call(path, 401, undefined, a.web, 'GET', remote)
      await me(b.web)
      ok('scoped grants, logout and independent process revocation')
      const dependent = await grant(b.web)
      await q("UPDATE grants SET expires_at=created_at+interval '1 microsecond' WHERE digest=$1", [
        digest(b.raw),
      ])
      await who(dependent, 401)
      await call(path, 401, undefined, b.web)
      ok('expired WEB parent invalidates otherwise valid child')
      const separated = await call('/api/login', 200, { ...login, email: 'second@example.org' })
      const orphan = await grant(separated.web)
      await q('UPDATE grants SET revoked_at=clock_timestamp() WHERE digest=$1', [
        digest(separated.raw),
      ])
      await who(orphan, 401)
      assert.equal(
        (await one('SELECT revoked_at FROM grants WHERE digest=$1', [digest(orphan)])).revoked_at,
        null,
      )
      await call(path, 401, undefined, separated.web)
      ok('parent-only revocation blocks an unrevoked child')
      const https = 'https://example.invalid'
      const prod = application(db, { NODE_ENV: 'production', PUBLIC_ORIGIN: https }, (x) =>
        logs.push(x),
      ).listen(0, '127.0.0.1')
      await once(prod, 'listening')
      try {
        const secure = await call(
          '/api/login',
          200,
          login,
          { origin: https },
          'POST',
          `http://127.0.0.1:${prod.address().port}`,
        )
        for (const flag of ['__Host-twiggy=', 'Secure', 'HttpOnly', 'SameSite=Strict', 'Path=/'])
          assert(secure.cookie.includes(flag))
      } finally {
        prod.closeAllConnections()
        prod.close()
      }
      ok('production cookie policy examined locally')
      // Four login attempts across both users have already consumed four source slots.
      for (let i = 0; i < 6; i++) await call('/api/login', 401, { email, password: 'wrong' })
      await call('/api/login', 429, login, {}, 'POST', remote)
      ok('persistent login limiter across processes')
    }
    assert(logs.length > 0)
    for (const log of logs) {
      assert.deepEqual(Object.keys(log).sort(), ['request_id', 'status'])
      assert.match(log.request_id, /^[a-f0-9-]{36}$/)
      assert(Number.isInteger(log.status))
    }
    ok('only status and generated request ID logged')
    console.log(action, 'passed', passed)
  } finally {
    if (child?.connected) {
      const exited = once(child, 'exit')
      child.disconnect()
      await exited
    }
    server.closeAllConnections()
    server.close()
  }
}
async function harness(db, token, user) {
  const probe = (await import('../../probes/phase-1/api/index.ts')).default
  const route = probe.router.stack.find(
    (x) => x.route?.path === '/mcp' && x.route.stack.length === 2,
  )
  const app = express()
  app.post('/mcp', bearer(db), express.json(), (req, res, next) => {
    res.locals.owner = res.locals.principal.user
    delete req.headers.authorization
    return route.route.stack.at(-1).handle(req, res, next)
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const client = new Client({ name: 'identity-audit', version: '1' })
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${server.address().port}/mcp`), {
        requestInit: { headers: auth(token) },
      }),
    )
    const result = await client.callTool({ name: 'view_cart', arguments: {} })
    assert.equal(result.structuredContent.subject, user)
  } finally {
    await client.close()
    server.closeAllConnections()
    server.close()
  }
}
