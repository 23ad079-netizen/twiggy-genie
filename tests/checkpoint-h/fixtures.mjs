import assert from 'node:assert/strict'
import { once } from 'node:events'
import { fork } from 'node:child_process'
import { createServer } from 'node:http'
import express from 'express'
import { randomUUID } from 'node:crypto'
import { openPool } from '../../packages/db/pool.ts'
import { application } from '../../apps/server/dist/app.js'
import { lifecycle } from '../../apps/server/dist/mcp/http.js'
import { reserveInference } from '../../apps/server/dist/agent/quota.js'
import { mock } from './quota.mjs'

export async function worker(config) {
  const p = fork(new URL(import.meta.url), [], {
    env: {
      NODE_ENV: 'test',
      SystemRoot: process.env.SystemRoot,
      ProgramFiles: process.env.ProgramFiles,
      TEMP: process.env.TEMP,
      TMP: process.env.TMP,
    },
    execArgv: [],
    silent: true,
  })
  p.stdout.on('data', (chunk) => {
    for (const line of String(chunk).split(/\r?\n/))
      if (/^browser (keyboard-enter|failed|passed|focus-[a-z]+)$/.test(line)) console.log(line)
  })
  const rpc = async (op, arg) => {
    const r = once(p, 'message', { signal: AbortSignal.timeout(op === 'focus' ? 80000 : 30000) })
    p.send({ op, arg })
    const [reply] = await r
    assert(!reply.error, op + ' failed')
    return reply.value
  }
  const close = async () => {
    if (p.exitCode === null && !p.killed) {
      const exit = once(p, 'exit')
      try {
        await rpc('stop')
      } finally {
        if (p.connected) p.kill()
        await exit
      }
    }
  }
  try {
    const w = await rpc('start', config)
    assert.equal(w.pid, p.pid)
    return { ...w, rpc, close }
  } catch (e) {
    p.kill()
    throw e
  }
}
if (process.send) {
  let db,
    app,
    server,
    origin,
    gate,
    release,
    held = false,
    plans = 0,
    listener,
    closed = 0,
    peak = 0
  const passive = [],
    events = [],
    calls = [],
    pairs = []
  const boot = randomUUID()
  const tickets = new Map()
  let guarded = false,
    hits = 0,
    queries = 0,
    drop = false,
    remaining = 0,
    delay = false,
    slowResponse
  function issue(path, method, action) {
    const ticket = randomUUID()
    tickets.set(ticket, { path, method, action, until: Date.now() + 10000 })
    return ticket
  }
  const real = globalThis.fetch
  let parent
  globalThis.fetch = async (url, init) => {
    assert.equal(new URL(url.url ?? url).href, origin + '/mcp')
    if (guarded) {
      const headers = new Headers(init?.headers ?? url.headers)
      headers.set('x-private', issue('/mcp', init?.method ?? url.method ?? 'GET'))
      init = { ...init, headers, redirect: 'error' }
    }
    const response = await real(url, init)
    pairs.push([parent, response.headers.get('x-request-id')])
    return response
  }
  async function dispatch(op, arg) {
    switch (op) {
      case 'start': {
        assert.equal(process.env.NODE_ENV, 'test')
        guarded = !!arg.isolated
        assert.match(arg.database, /^twiggy_test_[a-f0-9]{16}$/)
        assert.match(arg.role, /^tg_check_[a-f0-9]{20}$/)
        db = openPool({
          host: '127.0.0.1',
          port: 55439,
          user: 'twiggy_test',
          database: arg.database,
          password: arg.password,
        })
        db.on('acquire', () => {
          peak = Math.max(peak, db.totalCount)
        })
        const get = db.connect.bind(db)
        db.connect = async () => {
          if (gate && --gate === 0) {
            held = true
            await new Promise((r) => {
              release = r
            })
            held = false
          }
          const c = await get()
          if (drop) {
            drop = false
            c.release(true)
            throw Error('isolated disconnected client')
          }
          const query = c.query.bind(c)
          return {
            release: (bad) => c.release(bad),
            async query(sql, params) {
              queries++
              const r = await query(sql, params)
              if (sql === 'BEGIN') await query('SET LOCAL ROLE ' + arg.role)
              return r
            },
          }
        }
        const assets = express.static('apps/web/dist')
        server = createServer((req, res) => {
          if (guarded) {
            hits++
            const key = req.headers['x-private'],
              t = tickets.get(key)
            tickets.delete(key)
            if (
              !t ||
              t.path !== req.url ||
              t.method !== req.method ||
              Date.now() > t.until ||
              req.headers.host !== new URL(origin).host ||
              remaining-- <= 0
            )
              return res.writeHead(403).end()
            delete req.headers['x-private']
            if (t.action) {
              const run = async () => {
                if (t.action === 'cooldown') {
                  await assert.rejects(reserveInference(db, 'groq', 'fixture', 1), /MODEL_LIMIT/)
                  return app(req, res)
                }
                const result =
                  t.action === 'race'
                    ? await dispatch('reserve', { name: 'rpm', units: 1 })
                    : await mock(db, t.action)
                res
                  .writeHead(200, { 'content-type': 'application/json' })
                  .end(JSON.stringify(result))
              }
              run().catch(() => res.writeHead(500).end())
              return
            }
          }
          if (
            arg.browser &&
            req.method === 'GET' &&
            !req.url.startsWith('/api/') &&
            req.url !== '/mcp'
          )
            return assets(req, res, () => res.writeHead(404).end())
          if (req.url === '/mcp') {
            if (delay && req.method === 'POST') {
              delay = false
              gate = 2
            }
            assert(!req.headers.cookie)
            listener = () =>
              req.listeners('aborted').filter((f) => f.name === 'disconnect').length +
              res.listeners('close').filter((f) => f.name === 'disconnect').length
            res.once('close', () => {
              calls.push(res.getHeader('x-request-id'))
              if (held && !arg.slow) release()
            })
          }
          if (req.url.endsWith('/events')) res.once('close', () => closed++)
          if (arg.browser && req.url === '/api/chat') {
            const write = res.write.bind(res)
            res.write = (data) => {
              if (String(data).includes('"type":"tool_started"') && !slowResponse && arg.slow) {
                slowResponse = res
                delay = true
              }
              return write(data)
            }
          }
          app(req, res)
          if (req.url === '/api/chat') parent = res.getHeader('x-request-id')
        }).listen(0, '127.0.0.1')
        await once(server, 'listening')
        origin = 'http://127.0.0.1:' + server.address().port
        const debug = console.debug
        console.debug = (e) => passive.push(e)
        const log = console.info
        console.info = (e) => events.push(e)
        app = application(
          db,
          {
            NODE_ENV: 'test',
            PUBLIC_ORIGIN: origin,
            CHAT_ENABLED: 'true',
            TRANSPORT_DIAGNOSTICS: '1',
            QUOTE_KEY_VERSION: 'local',
            QUOTE_KEY: arg.key,
          },
          () => {},
          undefined,
          async (p) => {
            plans++
            return { action: 'search', query: p.query, quantity: p.quantity }
          },
        )
        console.info = log
        console.debug = debug
        return { origin, boot, pid: process.pid }
      }
      case 'budget':
        assert(guarded && Number.isInteger(arg) && arg >= 0 && arg <= 6)
        remaining = arg
        return true
      case 'ticket':
        if (
          arg.path === '/fixture' &&
          guarded &&
          arg.method === 'POST' &&
          ['race', 404, 429, 'timeout'].includes(arg.action)
        )
          return issue(arg.path, arg.method, arg.action)
        assert(!arg.action || (arg.action === 'cooldown' && arg.path === '/api/cart'))
        assert(
          guarded &&
            /^\/(health\/live|mcp|api\/(signup|cart|cart\/items|chat|mcp-token|logout|workspace|orders\/[a-f0-9-]+(\/events)?))$/.test(
              arg.path,
            ),
        )
        return issue(arg.path, arg.method, arg.action)
      case 'drop':
        assert(guarded)
        drop = true
        return true
      case 'interrupt':
        assert(slowResponse && held)
        slowResponse.destroy()
        if (held) release()
        return true
      case 'stall':
        gate = 2
        return true
      case 'stats':
        return {
          hits,
          queries,
          tickets: tickets.size,
          held,
          events,
          passive,
          calls,
          pairs,
          plans,
          closed,
          peak,
          listener: listener?.() ?? 0,
          leased: db.totalCount - db.idleCount,
          waiting: db.waitingCount,
          ...lifecycle,
        }
      case 'reserve':
        try {
          await reserveInference(db, arg.name, 'fixture', arg.units)
          return 1
        } catch (e) {
          assert.match(e.message, /MODEL_LIMIT/)
          return 0
        }
      case 'mock':
        return mock(db, arg)
      case 'focus': {
        const { browser } = await import('../browser/run.mjs')
        const previous = globalThis.fetch
        globalThis.fetch = (input, init) => {
          const url = new URL(input.url ?? input)
          assert(
            url.protocol === 'http:' &&
              url.hostname === '127.0.0.1' &&
              ['/mcp', '/json/list'].includes(url.pathname),
          )
          return real(input, { ...init, redirect: 'error' })
        }
        try {
          return await browser(db, null, true)
        } finally {
          globalThis.fetch = previous
        }
      }
      case 'stop':
        server?.closeAllConnections()
        server?.close()
        await db?.end()
        return true
      default:
        throw Error('unknown')
    }
  }
  process.on('message', async ({ op, arg }) => {
    try {
      process.send({ value: await dispatch(op, arg) })
    } catch (e) {
      process.send({ error: true, code: e.code })
    }
    if (op === 'stop') process.disconnect()
  })
}
