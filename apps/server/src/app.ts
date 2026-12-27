import { chat } from './routes/chat.ts'
import type { Planner } from './agent/providers.ts'
import { mountMcp } from './mcp/http.ts'
import { orders } from './routes/orders.ts'
import * as cart from './routes/cart.ts'
import { search, menu } from './commerce/catalogue.ts'
import { searchInput, menuInput } from './routes/restaurants.ts'
import express, { type Request, type Response, type ErrorRequestHandler } from 'express'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { http, Failure } from '@twiggy/contracts'
import { transaction, type Database, type Connection } from '@twiggy/db/pool'
import { migrations } from '@twiggy/db/migrate'
import { hashPassword, matches, csrf, Problem } from './auth/credentials.ts'
import { bearer, issue, resolveGrant, revoke, unauthorized, type Principal } from './auth/grants.ts'
import { reserve } from './auth/limits.ts'
import { createProfile, readProfile, updateProfile, endShopping } from './profiles.ts'

const boot = randomUUID()
const seconds = (max: number) => z.coerce.number().int().min(1).max(max).default(max)
export function settings(source: NodeJS.ProcessEnv) {
  const config = z
    .object({
      NODE_ENV: z.enum(['production', 'development', 'test']),
      PUBLIC_ORIGIN: z.url(),
      SESSION_TTL: seconds(43200),
      TOKEN_TTL: seconds(7200),
      EVAL_ENABLED: z.enum(['true', 'false']).default('true'),
    })
    .parse(source)
  const url = new URL(config.PUBLIC_ORIGIN)
  if (
    url.origin !== config.PUBLIC_ORIGIN ||
    !(
      url.protocol === 'https:' ||
      (url.protocol === 'http:' &&
        config.NODE_ENV !== 'production' &&
        ['localhost', '127.0.0.1'].includes(url.hostname))
    )
  )
    throw Error('Unsafe origin')
  return config
}
function body<T>(req: Request, schema: z.ZodType<T>) {
  const result = schema.safeParse(req.body)
  if (!result.success) throw new Problem(400, 'INVALID_INPUT')
  const containsNul = (value: unknown): boolean =>
    typeof value === 'string'
      ? value.includes('\0')
      : value !== null && typeof value === 'object' && Object.values(value).some(containsNul)
  if (containsNul(result.data)) throw new Problem(400, 'INVALID_INPUT')
  return result.data
}
export function application(
  db: Database,
  source: NodeJS.ProcessEnv,
  log: (row: { status: number; request_id: string }) => void = console.info,
  catalogueClock?: () => Date,
  planner?: Planner,
) {
  const cfg = settings(source)
  const secure = cfg.PUBLIC_ORIGIN.startsWith('https:')
  const name = secure ? '__Host-twiggy' : 'twiggy_local'
  const options = { secure, httpOnly: true, sameSite: 'strict' as const, path: '/' }
  const session = (req: Request) => {
    const values = (req.headers.cookie ?? '')
      .split(';')
      .map((x) => x.trim())
      .filter((x) => x.startsWith(`${name}=`))
    return values.length === 1 ? (values[0]?.slice(name.length + 1) ?? '') : ''
  }
  const send = (res: Response, raw: string) =>
    res
      .cookie(name, raw, { ...options, maxAge: cfg.SESSION_TTL * 1000 })
      .set('X-CSRF-Token', csrf(raw))
  const trace = source.TRANSPORT_DIAGNOSTICS === '1' ? console.debug.bind(console) : undefined
  const app = express()
  app.disable('x-powered-by')
  app.disable('etag')
  app.use((req, res, next) => {
    const request_id = randomUUID()
    res.locals.request_id = request_id
    if (
      trace &&
      (req.path === '/mcp' ||
        req.path === '/api/chat' ||
        req.path === '/api/mcp-token' ||
        req.path === '/api/logout' ||
        /^\/api\/orders\/[^/]+\/events$/.test(req.path))
    ) {
      const start = performance.now()
      let remaining = 24
      const observe = (event: string, child?: string) => {
        if (remaining-- <= 0) return
        try {
          trace({
            boot,
            request_id,
            event,
            ms: Math.round(performance.now() - start),
            ...(child && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(child)
              ? { child }
              : {}),
          })
        } catch {
          /* A failed diagnostic sink must not affect a request. */
        }
      }
      res.locals.observe = observe
      res.once('close', () => observe(res.writableFinished ? 'finished_close' : 'premature_close'))
      res.once('finish', () => observe('finished'))
    }
    res.set({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Request-ID': request_id,
    })
    res.once('finish', () => log({ request_id, status: res.statusCode }))
    if (
      req.originalUrl.includes('?') &&
      !(req.method === 'GET' && /^\/api\/restaurants(?:\/[^/]+\/menu)?$/.test(req.path))
    )
      throw new Problem(400, 'UNEXPECTED_QUERY')
    if (req.headers.origin !== undefined && req.headers.origin !== cfg.PUBLIC_ORIGIN)
      throw new Problem(403, 'ORIGIN')
    next()
  })
  app.get('/health/live', (_, res) => {
    res.json({ live: true })
  })
  app.get('/health/ready', async (_, res) => {
    const ready = await transaction(db, async (c) => {
      const records = (await c.query('SELECT digest FROM twiggy_migrations ORDER BY version')).rows
      const row = (
        await c.query(
          'SELECT (SELECT count(*) FROM seed_runs)=1 AND (SELECT count(*) FROM restaurants)=120 AND (SELECT count(*) FROM dishes)=3000 AS ready',
        )
      ).rows[0]
      return (
        row?.ready === true &&
        records.length === migrations.length &&
        records.every((r, i) => r.digest === migrations[i]?.hash)
      )
    })
    res.status(ready ? 200 : 503).json({ ready })
  })
  app.all('/mcp', bearer(db))
  app.use(express.json({ limit: '64kb', inflate: false }))
  mountMcp(
    app,
    db,
    cfg.PUBLIC_ORIGIN,
    catalogueClock,
    source.TRANSPORT_DIAGNOSTICS === '1' ? console.info : undefined,
  )
  const ip = (req: Request) => req.socket.remoteAddress ?? 'local'
  app.post('/api/eval/token', async (req, res) => {
    if (cfg.EVAL_ENABLED !== 'true') throw new Problem(404, 'NOT_FOUND')
    const spec = http['POST /api/eval/token']
    const p = body(req, spec.inputSchema)
    await reserve(db, 'eval', ip(req), JSON.stringify(p))
    const result = await transaction(db, async (c) => {
      const row = (
        await c.query(
          "INSERT INTO users(kind,state,expires_at) VALUES('EVAL','ACTIVE',clock_timestamp()+$1*interval '1 second') RETURNING id",
          [cfg.TOKEN_TTL],
        )
      ).rows[0]
      const user = String(row?.id)
      await createProfile(c, user, p)
      const { token } = await issue(c, user, 'EVAL', cfg.TOKEN_TTL)
      return spec.outputSchema.parse({ token })
    })
    res.json(result)
  })
  orders(app, db, session, cfg.PUBLIC_ORIGIN, catalogueClock)
  app.get('/api/cart', async (req, res) => {
    res.json(await cart.read(db, cart.access(req, session(req), cfg.PUBLIC_ORIGIN), catalogueClock))
  })
  app.post('/api/cart/items', async (req, res) => {
    res.json(
      await cart.write(db, cart.access(req, session(req), cfg.PUBLIC_ORIGIN), req, catalogueClock),
    )
  })
  app.use((req, _res, next) => {
    if (req.method !== 'GET' && req.headers.origin !== cfg.PUBLIC_ORIGIN)
      throw new Problem(403, 'ORIGIN')
    next()
  })
  if (planner && source.NODE_ENV !== 'test') throw Error('Test planner disabled')
  chat(app, db, source, session, catalogueClock, planner)
  app.post('/api/signup', async (req, res) => {
    const spec = http['POST /api/signup']
    const p = body(req, spec.inputSchema)
    await reserve(db, 'signup', ip(req), p.email)
    const hash = await hashPassword(p.password)
    const { raw, result } = await transaction(db, async (c) => {
      const row = (
        await c.query(
          "INSERT INTO users(email,password_hash,kind,state) VALUES($1,$2,'WEB','ACTIVE') ON CONFLICT(email) DO NOTHING RETURNING id",
          [p.email, hash],
        )
      ).rows[0]
      if (!row) throw new Problem(409, 'SIGNUP_CONFLICT')
      const user = String(row.id)
      await createProfile(c, user, p.profile)
      await revoke(c, session(req))
      return {
        raw: (await issue(c, user, 'SESSION', cfg.SESSION_TTL)).token,
        result: spec.outputSchema.parse({ user_id: user, profile: await readProfile(c, user) }),
      }
    })
    send(res, raw).status(201).json(result)
  })
  app.post('/api/login', async (req, res) => {
    const spec = http['POST /api/login']
    const p = body(req, spec.inputSchema)
    await reserve(db, 'login', ip(req), p.email)
    const row = await transaction(
      db,
      async (c) =>
        (
          await c.query(
            "SELECT id,password_hash FROM users WHERE email=$1 AND kind='WEB' AND state='ACTIVE'",
            [p.email],
          )
        ).rows[0],
    )
    if (!(await matches(p.password, row?.password_hash)) || !row) throw unauthorized()
    const raw = await transaction(db, async (c) => {
      if (
        !(
          await c.query(
            "SELECT id FROM users WHERE id=$1 AND password_hash=$2 AND state='ACTIVE' AND (expires_at IS NULL OR expires_at>clock_timestamp()) FOR SHARE",
            [row.id, row.password_hash],
          )
        ).rows.length
      )
        throw unauthorized()
      await revoke(c, session(req))
      return (await issue(c, String(row.id), 'SESSION', cfg.SESSION_TTL)).token
    })
    send(res, raw).json(spec.outputSchema.parse({ user_id: row.id }))
  })
  const web = <T>(
    req: Request,
    work: (c: Connection, p: Principal) => Promise<T>,
    exclusive = false,
  ) =>
    transaction(db, async (c) => {
      const raw = session(req)
      const p = await resolveGrant(c, raw, 'WEB', exclusive)
      if (req.method !== 'GET' && req.headers['x-csrf-token'] !== csrf(raw))
        throw new Problem(403, 'CSRF')
      return work(c, p)
    })
  app.get('/api/restaurants', async (req, res) => {
    res.json(await web(req, (c, p) => search(c, p, searchInput(req), catalogueClock)))
  })
  app.get('/api/restaurants/:restaurant_id/menu', async (req, res) => {
    res.json(await web(req, (c, p) => menu(c, p, menuInput(req), catalogueClock)))
  })
  app.get('/api/workspace', async (req, res) => {
    if (source.CHAT_ENABLED !== 'true') throw new Problem(503, 'CHAT_DISABLED')
    const data = await web(req, async (c, p) => {
      const current = (
        await c.query(
          "SELECT id,turn FROM conversations WHERE user_id=$1 AND redacted_context->>'session'=$2 ORDER BY updated_at DESC LIMIT 1",
          [p.user, p.id],
        )
      ).rows[0]
      const latest = (
        await c.query('SELECT id FROM orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1', [
          p.user,
        ])
      ).rows[0]
      return {
        conversation_id: current?.id,
        revision: current ? Number(current.turn) : undefined,
        order_id: latest?.id,
      }
    })
    res.json(data)
  })
  app.get('/api/profile', async (req, res) => {
    const profile = await web(req, (c, p) => readProfile(c, p.user))
    res.set('X-CSRF-Token', csrf(session(req))).json(profile)
  })
  app.patch('/api/profile', async (req, res) => {
    const patch = body(req, http['PATCH /api/profile'].inputSchema)
    res.json(await web(req, (c, p) => updateProfile(c, p.user, patch)))
  })
  app.post('/api/logout', async (req, res) => {
    body(req, http['POST /api/logout'].inputSchema)
    await web(req, (c) => revoke(c, session(req)), true)
    res.clearCookie(name, options).status(204).end()
  })
  app.post('/api/mcp-token', async (req, res) => {
    const spec = http['POST /api/mcp-token']
    body(req, spec.inputSchema)
    const user = await web(req, async (_, p) => p.user)
    await reserve(db, 'mint', ip(req), user)
    const token = await web(req, (c, p) => issue(c, p.user, 'HOST', cfg.TOKEN_TTL, p.id))
    res.json(spec.outputSchema.parse(token))
  })
  app.post('/api/shopping-session/end', async (req, res) => {
    const input = body(req, http['POST /api/shopping-session/end'].inputSchema)
    await web(req, (c, p) => endShopping(c, p.user, input))
    res.status(204).end()
  })
  app.use(['/api', '/health', '/mcp'], () => {
    throw new Problem(404, 'NOT_FOUND')
  })
  app.use(errors)
  return app
}
export const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  const fault =
    err instanceof Problem
      ? err
      : err.status === 413
        ? new Problem(413, 'TOO_LARGE')
        : err.status === 400 || err.status === 415
          ? new Problem(400, 'INVALID_INPUT')
          : new Problem(503, 'UNAVAILABLE')
  if (fault.status === 429) res.set('Retry-After', '60')
  res.status(fault.status).json(
    Failure.parse({
      request_id: res.locals.request_id,
      error: {
        code: fault.message,
        message: 'Request could not be completed',
        retryable: fault.status === 503 || fault.status === 429,
      },
    }),
  )
}
