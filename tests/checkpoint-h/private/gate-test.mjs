import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { randomBytes, randomUUID } from 'node:crypto'
import pg from 'pg'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { stamp, route, project, role as runtime, dbName } from './policy.mjs'
export async function check(db, role) {
  const rand = () => randomBytes(32).toString('hex')
  const host = project + '-aaaa-example.vercel.app',
    origin = 'https://' + host
  const env = {
    VERCEL_URL: host,
    VERCEL_ENV: 'preview',
    VERCEL_PROJECT_ID: 'canary',
    VERCEL_PROJECT_NAME: project,
    VERCEL_AUTOMATION_BYPASS_SECRET: rand(),
    H_SIGN: rand(),
    H_PASSWORD: rand(),
    H_QUOTE: rand(),
    H_HOP: rand(),
    H_HOST: 'ep-canary-pooler.c-1.ap-southeast-1.aws.neon.tech',
  }
  Object.assign(process.env, env)
  const realPool = pg.Pool,
    real = globalThis.fetch,
    info = console.info,
    debug = console.debug
  const slots = new Set(),
    log = []
  const server = createServer()
  try {
    pg.Pool = class {
      on() {}
      async query(q, v) {
        assert(q.startsWith('insert into h_slots'))
        const key = v.join('/')
        if (slots.has(key)) throw Error('replay')
        slots.add(key)
        return { rows: [{ db: dbName, u: runtime }] }
      }
      async connect() {
        const c = await db.connect()
        return {
          release: (x) => c.release(x),
          query: async (q, v) => {
            const r = await c.query(q, v)
            if (q === 'BEGIN') await c.query('SET LOCAL ROLE ' + role)
            return r
          },
        }
      }
    }
    console.info = console.debug = () => {}
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const base = 'http://127.0.0.1:' + server.address().port
    const local = async (path, init) => {
      const r = await real(base + path, { ...init, redirect: 'error' }).catch((e) => {
        console.log('http', e.cause?.code, e.cause?.name)
        throw e
      })
      log.push([path, init.method, r.status])
      return r
    }
    globalThis.fetch = async (url, init) => {
      assert.equal(url, origin + '/mcp')
      return local('/mcp', init)
    }
    const hook = registerHooks({
      resolve(specifier, context, next) {
        if (
          specifier.startsWith('../../apps/server/dist/') &&
          context.parentURL?.includes('/.twiggy/' + project + '/')
        )
          return { shortCircuit: true, url: pathToFileURL(specifier.slice(6)).href }
        return next(specifier, context)
      },
    })
    const { default: handler } = await import('../../../.twiggy/twiggy-h-iso-b73162/api/a.mjs')
    hook.deregister()
    server.on('request', (req, res) => {
      req.headers.host = host
      handler(req, res)
    })
    let creds = {}
    async function run(i, data) {
      const [, method, path] = route(i, 0)
      const body = JSON.stringify(data)
      const headers = { ...creds, origin, 'content-type': 'application/json', 'x-h-path': path }
      headers['x-h-ticket'] = stamp(env.H_SIGN, origin, i, 0, method, path, headers, body)
      return local('/api/a', { method, body, headers })
    }
    assert.equal((await local('/api/a', { method: 'GET' })).status, 403)
    const signup = await run(1, {
      email: randomUUID() + '@example.org',
      password: randomUUID(),
      profile: {
        city: 'Bengaluru',
        diet: 'veg',
        allergens: [],
        budget: 3000,
        lat: 13.04,
        lng: 77.61,
        address: 'Synthetic',
      },
    })
    assert.equal(signup.status, 201)
    creds = {
      cookie: signup.headers.get('set-cookie').split(';')[0],
      'x-csrf-token': signup.headers.get('x-csrf-token'),
    }
    const add = {
      action: 'add',
      cart_version: 0,
      dish_id: 'D0001',
      quantity: 1,
      request_id: randomUUID(),
    }
    assert.equal((await run(4, add)).status, 200)
    assert.equal((await run(4, add)).status, 403)
    const review = await run(5, { message: 'review', turn_id: randomUUID() })
    assert.equal(review.status, 200)
    const rows = (await review.text())
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    console.log(
      'tool stream',
      rows.map((e) => e.type),
    )
    assert(rows.some((e) => e.type === 'quote'))
    assert.equal(log.filter((l) => l[0] === '/mcp').length, 5)
    assert.equal((await db.query('select id from orders')).rows.length, 0)
  } catch (e) {
    console.log(
      'gate',
      e.name,
      e.stack
        .split('\n')
        .slice(1, 5)
        .map((l) => l.match(/[\w.-]+\.m?js:\d+/)?.[0]),
    )
    throw e
  } finally {
    console.info = info
    console.debug = debug
    pg.Pool = realPool
    globalThis.fetch = real
    server.closeAllConnections()
    server.close()
    console.log('local signed arrivals', log)
    for (const k of Object.keys(env)) delete process.env[k]
  }
}
