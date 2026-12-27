import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { digest } from '../../apps/server/dist/auth/credentials.js'
export async function isolated({ a, b, sql, contend, test }) {
  const cap = [2, 4, 23, 4, 4, 4, 7, 3],
    workers = [a, b]
  assert(workers.every((w) => /^http:\/\/127\.0\.0\.1:\d+$/.test(w.origin)))
  let used = 0,
    step = 0,
    conversation_id
  const stats = (w) => w.rpc('stats')
  async function batch(fn) {
    const i = step++
    await test('isolated ' + step, async () => {
      const now = async () =>
        (await Promise.all(workers.map(stats))).reduce((sum, s) => sum + s.hits, 0)
      const before = await now()
      try {
        await fn()
      } finally {
        const delta = (await now()) - before
        used += delta
        console.log('arrivals', step, delta, 'ceiling', cap[i], 'cumulative', used)
        assert(delta <= cap[i] && used <= 51)
      }
      return { used }
    })
  }
  async function send(w, path, user, body, n = 1, options = {}) {
    const method = body === undefined ? 'GET' : 'POST'
    await w.rpc('budget', n)
    const key = await w.rpc('ticket', { method, path, action: options.action })
    const headers = {
      origin: w.origin,
      'content-type': 'application/json',
      'x-private': key,
      ...user,
    }
    const t = performance.now()
    const r = await fetch(w.origin + path, {
      method,
      headers,
      body: JSON.stringify(body),
      signal: options.signal,
      redirect: 'error',
    })
    if (path === '/api/chat')
      console.log('chat headers', w === a ? 'A' : 'B', r.status, Math.round(performance.now() - t))
    return r
  }
  const signup = async () => {
    const r = await send(
      a,
      '/api/signup',
      {},
      {
        email: randomUUID() + '@example.org',
        password: randomUUID(),
        profile: {
          city: 'Bengaluru',
          diet: 'veg',
          allergens: [],
          budget: 3000,
          lat: 13.04221,
          lng: 77.61355,
          address: 'Fixture',
        },
      },
    )
    assert.equal(r.status, 201)
    return {
      cookie: r.headers.get('set-cookie').split(';')[0],
      'x-csrf-token': r.headers.get('x-csrf-token'),
    }
  }
  const one = async (q, v) => (await sql(q, v))[0]
  const totals = async (n) => {
    const row = await one(
      "select count(*)::int orders,(select count(*)::int from approval_events) approvals,(select count(*)::int from requests where operation='PLACE_ORDER' and outcome='PLACED') receipts from orders",
    )
    assert.deepEqual(row, { orders: n, approvals: n, receipts: n })
    console.log(row)
  }
  let x, y, host, order, exact
  const turn = (message, display_id) => ({
    message,
    display_id,
    conversation_id,
    turn_id: randomUUID(),
  })
  async function chat(w, data, n) {
    const t = performance.now()
    const r = await send(w, '/api/chat', x, data, n)
    assert.equal(r.status, 200)
    let raw = '',
      first
    for await (const bytes of r.body) {
      first ??= performance.now() - t
      raw += Buffer.from(bytes).toString()
    }
    const events = raw
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    console.log(
      'first byte ms',
      Math.round(first),
      'events',
      events.length,
      'nested',
      (await stats(w)).pairs.length,
    )
    assert.equal(events.at(-1).type, 'done')
    conversation_id ??= events[0].conversation_id
    return Object.fromEntries(events.map((e) => [e.type, e]))
  }
  await batch(async () => {
    assert.equal((await fetch(a.origin + '/health/live', { redirect: 'error' })).status, 403)
    assert.equal((await send(a, '/health/live')).status, 200)
    const r = await one(
      'select current_database() db,(select count(*) from twiggy_migrations)::int migrations,(select count(*) from users)::int users,(select count(*) from dishes)::int dishes',
    )
    assert(
      /^twiggy_test_[a-f0-9]{16}$/.test(r.db) && r.migrations === 6 && !r.users && r.dishes === 2,
    )
    await totals(0)
  })
  await batch(async () => {
    x = await signup()
    y = await signup()
    assert(x.cookie !== y.cookie && x['x-csrf-token'] && y['x-csrf-token'])
    const token = (await (await send(a, '/api/mcp-token', y, {})).json()).token
    assert(token)
    host = {
      authorization: 'Bearer ' + token,
      accept: 'text/event-stream, application/json',
      'mcp-protocol-version': '2025-11-25',
    }
    const r = await send(a, '/api/cart/items', x, {
      action: 'add',
      cart_version: 0,
      dish_id: 'D0001',
      quantity: 1,
      request_id: randomUUID(),
    })
    assert.equal(r.status, 200)
    assert.equal((await r.json()).total, 343)
  })
  await batch(async () => {
    const review = async () => {
      const q = (await chat(a, turn('review'), 6)).quote.quote
      assert.equal(q.cart.total, 343)
      assert(!q.requires_extra)
      console.log('Fixture review INR 343, fee', q.cart.fee, 'single explicit test approval')
      return q.display_id
    }
    const lost = await review()
    assert.equal(
      (await sql('delete from quote_envelopes where display_id=$1 returning 1', [lost])).length,
      1,
    )
    const refused = await chat(a, turn('confirm', lost), 5)
    assert.equal(refused.error.code, 'REPREVIEW_REQUIRED')
    await totals(0)
    const fresh = await review()
    assert(fresh && fresh !== lost)
    exact = turn('confirm', fresh)
    assert.equal((await stats(b)).hits, 0)
    // Downstream adapter receives the committed server result. Never deliver it to the consumer.
    async function relay() {
      const result = await chat(b, exact, 6)
      order = result.receipt.order.order_id
      assert(order)
      throw Error('downstream receipt withheld')
    }
    await assert.rejects(relay(), /downstream receipt withheld/)
    await totals(1)
  })
  const path = '/api/orders/' + order
  await batch(async () => {
    assert((await (await send(a, '/api/workspace', x)).json()).order_id === order)
    assert((await chat(a, exact, 1)).recovery.order_id === order)
    assert.equal((await send(a, '/api/chat', x, { ...exact, message: 'show cart' })).status, 409)
    assert.equal((await send(b, path, y)).status, 404)
    await totals(1)
  })
  await batch(async () => {
    const ev = path + '/events'
    const reader = (await send(a, ev, x)).body.getReader()
    assert.match(new TextDecoder().decode((await reader.read()).value), /^id: 1\n/)
    await wait(120)
    assert.equal((await stats(a)).leased, 0)
    assert.equal(
      (
        await sql(
          "select 1 from pg_stat_activity where datname=current_database() and state like 'idle in transaction%'",
        )
      ).length,
      0,
    )
    await reader.cancel()
    await wait(200)
    const snap = await stats(a)
    assert(snap.closed === 1 && snap.passive.some((e) => e.event === 'stream_timer_cleared'))
    const due = await one(
      'select extract(epoch from next_due_at-clock_timestamp())*1000 ms from orders',
    )
    assert(+due.ms > 0)
    await wait(+due.ms + 30)
    assert.equal((await stats(a)).queries, snap.queries)
    const reads = await Promise.all(workers.map(async (w) => (await send(w, path, x)).json()))
    assert(reads.every((r) => r.status === 'ACCEPTED' && r.history.length === 2))
    const text = await (await send(b, ev, { ...x, 'last-event-id': '1' })).text()
    assert.deepEqual(text.match(/^id: \d+/gm), ['id: 2'])
    assert.equal((await sql('select 1 from order_status_history')).length, 2)
    assert((await stats(b)).passive.some((e) => e.event === 'stream_timer_cleared'))
    console.log('SSE closed, idle leases 0, quiet gap, raced two reads, cursor 1 -> 2')
  })
  const call = {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: 'view_cart', arguments: {} },
  }
  await batch(async () => {
    for (const mode of ['abort', 'deadline']) {
      const before = await stats(b)
      await b.rpc('stall')
      const abort = new AbortController()
      const start = performance.now()
      const promise = send(b, '/mcp', host, call, 1, { signal: abort.signal }).then(
        async (r) => {
          const headersMs = Math.round(performance.now() - start)
          await r.text().catch(() => {})
          console.log('MCP headers ms', headersMs)
          return r.status
        },
        (e) => e.name,
      )
      await wait(150)
      const armed = await stats(b)
      assert(armed.held && armed.listener === 2 && armed.timers === 1)
      if (mode === 'abort') abort.abort()
      const result = await promise
      await wait(250)
      const s = await stats(b)
      console.log(
        mode,
        result,
        Math.round(performance.now() - start),
        'listeners timers leased',
        s.listener,
        s.timers,
        s.leased,
      )
      if (mode === 'abort') assert(result === 'AbortError' && s.aborted === before.aborted + 1)
      else assert(s.deadlines === before.deadlines + 1 && performance.now() - start >= 19950)
      assert(
        s.disposed === s.started && s.listener + s.timers + s.leased + s.failed + s.waiting === 0,
      )
    }
    await a.rpc('drop')
    assert.equal((await send(a, '/api/cart', x)).status, 503)
    assert.equal((await send(a, '/api/cart', x)).status, 200)
  })
  await batch(async () => {
    const bucket = digest('model/rpm')
    await sql(
      "insert into rate_events(bucket_digest,operation,reserved_at,units,expires_at) select $1,'model',now(),1,now()+interval '1 day' from generate_series(1,7)",
      [bucket],
    )
    const fixture = async (w, action) => (await send(w, '/fixture', {}, {}, 1, { action })).json()
    const { wins, queued } = await contend('rpm', () =>
      Promise.all(workers.map((w) => fixture(w, 'race'))),
    )
    assert.equal(wins[0] + wins[1], 1)
    console.log('queued', queued, 'admissions', wins)
    for (const action of ['timeout', 404, 429]) {
      const r = await fixture(a, action)
      assert(r.status === action && r.calls === 1)
      console.log('stub', action, 'one injected send')
    }
    const rest = await send(b, '/api/cart', y, undefined, 1, { action: 'cooldown' })
    assert.equal(rest.status, 200)
    assert.equal((await rest.json()).items.length, 0)
    const m = await send(
      b,
      '/mcp',
      { ...host, accept: 'application/json, text/event-stream' },
      call,
    )
    assert.equal(m.status, 200)
    const body = await m.json()
    assert(!body.error && !body.result.isError)
  })
  await batch(async () => {
    assert.equal((await send(a, '/api/logout', y, {})).status, 204)
    assert.equal((await send(b, '/mcp', host)).status, 401)
    assert.equal((await send(a, '/api/logout', x, {})).status, 204)
    await totals(1)
    assert.equal(
      (await sql('select 1 from grants where revoked_at is null and expires_at>clock_timestamp()'))
        .length,
      0,
    )
    for (const w of workers) {
      const s = await stats(w)
      assert(!s.tickets && !s.plans)
    }
    console.log('revoked, zero active grants, zero planner calls')
  })
}
