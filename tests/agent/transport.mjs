import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { application } from '../../apps/server/dist/app.js'
import { lifecycle } from '../../apps/server/dist/mcp/http.js'
import { migrate } from '../../packages/db/migrate.ts'
import { openClient, discovery, invoke } from '../mcp/client.mjs'
export async function exercise(_, db) {
  await migrate(db)
  const rows = [],
    log = console.info
  console.info = (r) => rows.push(r)
  let stall = 0
  const wrapped = Object.create(db)
  wrapped.connect = async () => {
    if (stall && --stall === 0) await delay(20200)
    return db.connect()
  }
  const app = application(
    wrapped,
    { NODE_ENV: 'test', PUBLIC_ORIGIN: 'http://localhost', TRANSPORT_DIAGNOSTICS: '1' },
    () => {},
  )
  console.info = log
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const base = 'http://127.0.0.1:' + server.address().port
    const token = (
      await (
        await fetch(base + '/api/eval/token', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ city: 'Bengaluru', diet: 'veg', allergens: [], budget: 1000 }),
        })
      ).json()
    ).token
    for (const legacy of [false, true]) {
      const client = await openClient(base, token, legacy)
      try {
        await discovery(client)
        await invoke(client, 'view_cart')
      } finally {
        await client.close()
      }
    }
    await delay(200)
    log('normal SDK', lifecycle)
    const raw = (signal) =>
      fetch(base + '/mcp', {
        signal,
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + token,
          accept: 'text/event-stream, application/json',
          'content-type': 'application/json',
          'mcp-protocol-version': '2025-11-25',
        },
        body: JSON.stringify({
          id: 1,
          jsonrpc: '2.0',
          method: 'tools/call',
          params: { name: 'view_cart', arguments: {} },
        }),
      })
    const ac = new AbortController()
    stall = 2
    const pending = raw(ac.signal).catch((e) => e.name)
    for (let i = 0; i < 200 && stall; i++) await delay(10)
    assert.equal(stall, 0)
    ac.abort()
    assert.equal(await pending, 'AbortError')
    await delay(100)
    assert(lifecycle.aborted > 0)
    stall = 2
    const start = performance.now()
    const timeout = await raw()
    await timeout.text().catch(() => {})
    log('stalled response', timeout.status, Math.round(performance.now() - start))
    await delay(700)
    log(
      'end',
      lifecycle,
      rows.reduce((a, r) => {
        a[r.event] = (a[r.event] ?? 0) + 1
        return a
      }, {}),
    )
    assert.equal(lifecycle.active, 0)
    assert.equal(lifecycle.timers, 0)
    assert.equal(lifecycle.deadlines, 1)
    assert.equal(lifecycle.disposed, lifecycle.started)
    assert.equal(db.totalCount, db.idleCount)
    assert(rows.every((r) => Object.keys(r).sort().join() === 'event,leased,ms,request_id,timer'))
  } finally {
    server.closeAllConnections()
    server.close()
  }
}
