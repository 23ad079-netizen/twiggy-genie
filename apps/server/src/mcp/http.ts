import {
  createMcpHandler,
  WebStandardStreamableHTTPServerTransport,
  isLegacyRequest,
} from '@modelcontextprotocol/server'
import type { Express } from 'express'
import type { Database, Connection } from '@twiggy/db/pool'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { resolveGrant, type Principal } from '../auth/grants.ts'
import { Problem } from '../auth/credentials.ts'
import { fence } from '../agent/turns.ts'
import { commerceServer } from './tools.ts'

// Diagnostic counters only. No server, token, subject or session survives the request.
export const lifecycle = {
  active: 0,
  started: 0,
  aborted: 0,
  disposed: 0,
  failed: 0,
  deadlines: 0,
  timers: 0,
}
export function mountMcp(
  app: Express,
  db: Database,
  origin: string,
  clock?: () => Date,
  trace?: (event: object) => void,
) {
  app.all('/mcp', async (req, res) => {
    if (res.destroyed || req.aborted) return
    const principal: Principal = res.locals.principal
    const token = req.headers.authorization?.slice(7) ?? ''
    if (req.method !== 'POST') {
      res.set('Allow', 'POST').status(405).end()
      return
    }
    if (!req.is('application/json')) throw new Problem(415, 'INVALID_INPUT')
    if (!req.body || JSON.stringify(req.body).includes('\\u0000'))
      throw new Problem(400, 'INVALID_INPUT')
    const meta = req.body?.params?._meta
    const reserved =
      /(?:^|[./:])(?:x[-_])?(?:user|owner|principal|approval|approved|turn|fence|purpose|subject|genie|trusted)(?:[-_]|id|$)/i
    if (
      [
        ...Object.keys(req.headers),
        ...Object.keys(req.body),
        ...Object.keys(meta ?? {}),
        ...Object.keys(req.body?.params ?? {}),
      ].some((k) => reserved.test(k) && !/^user-agent$/i.test(k))
    )
      throw new Problem(403, 'UNTRUSTED_METADATA')
    const stop = new AbortController()
    const started = performance.now()
    let leased = 0
    let timer = true
    const emit = (event: string) =>
      trace?.({
        request_id: res.locals.request_id,
        event,
        leased,
        timer,
        ms: Math.round(performance.now() - started),
      })
    const observed: Database = Object.create(db)
    observed.connect = async () => {
      const c = await db.connect()
      if (stop.signal.aborted) {
        c.release()
        throw new Problem(503, 'ABORTED')
      }
      leased++
      return {
        query: (sql, args) => c.query(sql, args),
        release(discard) {
          try {
            c.release(discard)
          } finally {
            leased--
            emit('released')
          }
        },
      }
    }
    res.once('finish', () => emit('finish'))
    const auth = async (c: Connection) => {
      const p = await resolveGrant(c, token, 'MCP')
      if (stop.signal.aborted || p.user !== principal.user || p.id !== principal.id)
        throw new Problem(403, 'SCOPE')
      if (p.purpose === 'GENIE') {
        const row = await fence(c, p)
        if ((row.redacted_result as { pending: boolean }).pending)
          p.approval = { turn: String(row.turn_id), key: String(row.id) }
      }
      return p
    }
    const factory = () => commerceServer(observed, auth, clock)
    const headers = new Headers()
    for (const [key, value] of Object.entries(req.headers)) {
      if (
        value !== undefined &&
        (/^(accept|content-type|origin)$/.test(key) || key.startsWith('mcp-'))
      )
        headers.set(key, String(value))
    }
    const request = new Request(new URL('/mcp', origin), {
      method: 'POST',
      headers,
      signal: stop.signal,
    })
    const sse = req.get('accept')?.trim().startsWith('text/event-stream') === true
    let close = async () => {}
    const disconnect = () => {
      emit(req.aborted ? 'request_aborted' : 'response_close')
      if (!res.writableFinished && !stop.signal.aborted) {
        lifecycle.aborted++
        stop.abort()
      }
    }
    req.once('aborted', disconnect)
    res.once('close', disconnect)
    lifecycle.timers++
    lifecycle.active++
    lifecycle.started++
    const deadline = setTimeout(() => {
      lifecycle.deadlines++
      emit('deadline')
      stop.abort()
      if (!res.headersSent) res.status(503).json({ error: 'TIMEOUT' })
      else res.end()
    }, 20000)
    try {
      let response: Response
      if (await isLegacyRequest(request, req.body)) {
        const server = factory()
        const transport = new WebStandardStreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
          enableJsonResponse: !sse,
        })
        close = () => server.close()
        await server.connect(transport)
        response = await transport.handleRequest(request, { parsedBody: req.body })
      } else {
        const handler = createMcpHandler(factory, {
          legacy: 'reject',
          responseMode: sse ? 'sse' : 'auto',
        })
        close = () => handler.close()
        response = await handler.fetch(request, { parsedBody: req.body })
      }
      if (stop.signal.aborted) {
        await response.body?.cancel()
        return
      }
      res.status(response.status)
      response.headers.forEach((value, key) => {
        if (key !== 'cache-control') res.setHeader(key, value)
      })
      if (response.body) await pipeline(Readable.from(response.body), res, { signal: stop.signal })
      else res.end()
    } catch {
      if (!stop.signal.aborted && !res.headersSent) throw new Problem(503, 'UNAVAILABLE')
      if (!res.destroyed) res.end()
    } finally {
      clearTimeout(deadline)
      lifecycle.timers--
      timer = false
      req.off('aborted', disconnect)
      if (!res.writableEnded && !res.destroyed) res.off('close', disconnect)
      try {
        await close()
        lifecycle.disposed++
        emit('disposed')
      } catch {
        lifecycle.failed++
        emit('dispose_failed')
      } finally {
        lifecycle.active--
      }
    }
  })
}
