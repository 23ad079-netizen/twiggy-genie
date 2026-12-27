import { randomUUID } from 'node:crypto'
import { AsyncLocalStorage } from 'node:async_hooks'
import pg from 'pg'
import { application } from '../../apps/server/dist/app.js'
import { reserveInference } from '../../apps/server/dist/agent/quota.js'
import { mock } from './quota.mjs'
import {
  database,
  dbName,
  role,
  verify,
  originFor,
  demand,
  childRequest,
  project,
} from './policy.mjs'
import { pin } from './binding.mjs'
const boot = randomUUID(),
  scope = new AsyncLocalStorage()
const send = globalThis.fetch
let count = 0
const env = process.env
const origin = originFor(env)
demand(
  env.VERCEL_PROJECT_ID === pin.project &&
    env.VERCEL_PROJECT_NAME === project &&
    env.VERCEL_AUTOMATION_BYPASS_SECRET?.length >= 20,
)
const keys = [env.H_SIGN, env.H_HOP, env.H_QUOTE, env.H_PASSWORD]
demand(keys.every((k) => /^[a-f0-9]{64}$/.test(k ?? '')) && new Set(keys).size === 4)
const pool = new pg.Pool(database(env.H_HOST, env.H_PASSWORD, pin.host))
pool.on('error', () => console.info('idle client discarded'))
globalThis.fetch = (input, init) =>
  send(
    ...childRequest(
      origin,
      input,
      init,
      scope.getStore(),
      env.H_HOP,
      env.VERCEL_AUTOMATION_BYPASS_SECRET,
    ),
  )
const safe = (v, max = 32) =>
  /^[A-Za-z0-9_:-]{1,32}$/.test(String(v ?? '')) ? String(v).slice(0, max) : 'ERR'
const db = {
  async connect() {
    const ctx = scope.getStore()
    if (!ctx) {
      console.info({ boot, slot: -1, event: 'missing_scope' })
      demand(false)
    }
    ctx.acquired++
    if (!ctx.nested && [17, 18].includes(ctx.i) && ctx.acquired === 2) {
      console.info({ boot, slot: ctx.i, event: 'armed' })
      await new Promise((resolve) => {
        const done = () => {
          clearTimeout(timer)
          ctx.res.off('close', done)
          resolve()
        }
        const timer = setTimeout(done, 21200)
        ctx.res.once('close', done)
        if (ctx.res.destroyed) done()
      })
    }
    let c
    try {
      c = await pool.connect()
    } catch (e) {
      console.info({
        boot,
        slot: ctx.i,
        event: 'connect_error',
        name: safe(e?.name),
        code: safe(e?.code),
      })
      throw e
    }
    if (ctx.i === 19) {
      c.release(true)
      throw Error('client discarded')
    }
    ctx.leased++
    if (ctx.i <= 2) ctx.stage = 'connected'
    if (ctx.i >= 13 && ctx.i <= 18)
      console.info({ boot, slot: ctx.i, event: 'acquire', leased: ctx.leased })
    return {
      query: (q, v) => {
        const verb =
          typeof q === 'string'
            ? q.trim().split(/\s+/)[0].replace(/[^A-Za-z_]/g, '').slice(0, 12)
            : 'QUERY'
        if (ctx.i <= 2) ctx.verbs.push(verb)
        return c.query(q, v).catch((e) => {
          console.info({
            boot,
            slot: ctx.i,
            event: 'query_error',
            name: safe(e?.name),
            code: safe(e?.code),
            verb,
          })
          throw e
        })
      },
      release: (bad) => {
        ctx.leased--
        c.release(bad)
        if (ctx.i >= 13 && ctx.i <= 18)
          console.info({ boot, slot: ctx.i, event: 'release', leased: ctx.leased })
      },
    }
  },
}
const app = application(
  db,
  {
    NODE_ENV: 'production',
    INFERENCE_PROVIDER: 'disabled',
    CHAT_ENABLED: 'true',
    PUBLIC_ORIGIN: origin,
    EVAL_ENABLED: 'false',
    QUOTE_KEY: Buffer.from(env.H_QUOTE, 'hex').toString('base64'),
    QUOTE_KEY_VERSION: 'fixture',
    TRANSPORT_DIAGNOSTICS: '1',
  },
  () => {},
)
export function handler(target) {
  return async (req, res) => {
    try {
      res.setHeader('Cache-Control', 'private, no-store')
      const path = req.headers['x-h-path'] ?? req.url
      demand(req.url === '/api/' + target || (req.url === '/mcp' && path === '/mcp'))
      const nested = req.url === '/mcp'
      demand(
        req.headers.host === env.VERCEL_URL && typeof path === 'string' && Date.now() < pin.until,
      )
      const chunks = []
      let bytes = 0
      for await (const chunk of req) {
        bytes += Buffer.byteLength(chunk)
        demand(bytes < 65536)
        chunks.push(Buffer.from(chunk))
      }
      const body = Buffer.concat(chunks).toString('utf8')
      const headers = {}
      for (const [name, v] of Object.entries(req.headers))
        if (
          [
            'host',
            'authorization',
            'content-type',
            'accept',
            'x-csrf-token',
            'last-event-id',
            'origin',
            'x-h-ticket',
          ].includes(name) ||
          name.startsWith('mcp-')
        )
          headers[name] = v
      const cookies = (req.headers.cookie ?? '')
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s.startsWith('__Host-twiggy='))
      demand(cookies.length <= 1)
      if (cookies.length) headers.cookie = cookies[0]
      const { i, child } = verify(
        nested ? env.H_HOP : env.H_SIGN,
        origin,
        target,
        req.method,
        path,
        headers,
        body,
      )
      demand(nested === !!child)
      delete headers['x-h-ticket']
      const row = (
        await pool.query(
          'insert into h_slots(slot,hop) values($1,$2) returning current_database() as db,current_user as u',
          [i, child],
        )
      ).rows[0]
      demand(row.db === dbName && row.u === role)
      const ctx = { i, child: 0, nested, res, leased: 0, acquired: 0, verbs: [] }
      res.setHeader('x-h-boot', boot)
      res.setHeader('x-h-sequence', String(++count))
      await scope.run(ctx, async () => {
        if (i === 0) {
          const baseline = (
            await pool.query(
              'select (select count(*) from twiggy_migrations)=6 and (select count(*) from restaurants)=1 and (select count(*) from dishes)=1 and not exists(select 1 from users) and not exists(select 1 from orders) as ready',
            )
          ).rows[0]
          demand(baseline.ready)
        }
        if (i >= 21 && i <= 25) {
          let result
          if (i < 23) {
            try {
              await reserveInference(db, 'rpm', 'fixture', 1)
              result = 1
            } catch (e) {
              demand(e.message === 'MODEL_LIMIT')
              result = 0
            }
          } else result = await mock(db, ['timeout', 404, 429][i - 23])
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(result))
          return
        }
        if (i === 26) {
          let denied = false
          try {
            await reserveInference(db, 'groq', 'fixture', 1)
          } catch (e) {
            denied = e.message === 'MODEL_LIMIT'
          }
          demand(denied)
        }
        demand(
          !req.headers['content-encoding'] &&
            (!body ||
              (req.method === 'POST' && /^application\/json(;|$)/i.test(headers['content-type']))),
        )
        req.url = path
        delete req.originalUrl
        req.headers = headers
        if (body) {
          headers['content-length'] = String(Buffer.byteLength(body))
          const value = JSON.parse(body)
          demand(value && typeof value === 'object' && !Array.isArray(value))
          req.body = value
          req._body = true
        }
        const completion = new Promise((resolve) =>
          res.once('close', () => {
            console.info({
              boot,
              slot: i,
              hop: child,
              event: 'closed',
              status: res.statusCode,
              nestedCount: ctx.child,
              leased: ctx.leased,
              ...(i <= 2 ? { acquired: ctx.acquired, verbs: ctx.verbs.slice(-12) } : {}),
            })
            resolve()
          }),
        )
        app(req, res)
        await completion
      })
    } catch {
      if (!res.headersSent) res.writeHead(403)
      res.end()
    }
  }
}
