import type { Express, Request } from 'express'
import type { Database } from '@twiggy/db/pool'
import { Id, OrderEvent, OrderRef } from '@twiggy/contracts'
import { Problem } from '../auth/credentials.ts'
import { access } from './cart.ts'
import { previewOrder } from '../commerce/preview.ts'
import { placeOrder } from '../commerce/checkout.ts'
import { trackOrder, cancelOrder, historySource } from '../commerce/orders.ts'

export function orders(
  app: Express,
  db: Database,
  session: (r: Request) => string,
  origin: string,
  clock?: () => Date,
) {
  const auth = (req: Request) => access(req, session(req), origin)
  app.post('/api/orders/preview', async (req, res) => {
    res.json(await previewOrder(db, auth(req), req.body, clock))
  })
  app.post('/api/orders', async (req, res) => {
    const key = req.headers['idempotency-key']
    let input = req.body
    if (key !== undefined) {
      if (
        typeof key !== 'string' ||
        !Id.safeParse(key).success ||
        !input ||
        typeof input !== 'object' ||
        Array.isArray(input) ||
        (Object.hasOwn(input, 'request_id') &&
          (typeof input.request_id !== 'string' ||
            input.request_id.toLowerCase() !== key.toLowerCase()))
      )
        throw new Problem(400, 'INVALID_KEY')
      input = { ...input, request_id: key }
    }
    res.json(await placeOrder(db, auth(req), input, clock))
  })
  app.get('/api/orders/:order_id', async (req, res) => {
    res.json(await trackOrder(db, auth(req), req.params.order_id, clock))
  })
  app.post('/api/orders/:order_id/cancel', async (req, res) => {
    const input = req.body ?? {}
    if (
      typeof input !== 'object' ||
      Array.isArray(input) ||
      Object.hasOwn(input, 'order_id') ||
      !OrderRef.safeParse({ ...input, order_id: req.params.order_id }).success
    )
      throw new Problem(400, 'INVALID_INPUT')
    res.json(await cancelOrder(db, auth(req), req.params.order_id, clock))
  })
  app.get('/api/orders/:order_id/events', async (req, res) => {
    const stop = new AbortController()
    const timer = setTimeout(() => {
      stop.abort()
      res.locals.observe?.('stream_deadline')
      res.end()
    }, 20000)
    res.once('close', () => stop.abort())
    const last = req.get('Last-Event-ID') ?? ''
    try {
      for await (const event of historySource(
        db,
        auth(req),
        req.params.order_id,
        /^\d+$/.test(last) ? Number(last) : 0,
        stop.signal,
        clock,
      )) {
        if (stop.signal.aborted) break
        if (!res.headersSent) res.type('text/event-stream')
        res.locals.observe?.('history_event')
        res.write(
          `id: ${event.seq}\nevent: status\ndata: ${JSON.stringify(OrderEvent.parse(event))}\n\n`,
        )
      }
      if (!res.headersSent) res.type('text/event-stream')
      res.end()
    } catch (error) {
      if (!res.headersSent) throw error
      res.end()
    } finally {
      clearTimeout(timer)
      res.locals.observe?.('stream_timer_cleared')
    }
  })
}
