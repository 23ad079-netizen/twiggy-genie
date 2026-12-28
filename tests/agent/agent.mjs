import { createServer } from 'node:http'
import { once } from 'node:events'
import { randomUUID, randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'
import { application } from '../../apps/server/dist/app.js'
import { transaction } from '../../packages/db/pool.ts'
import { migrate } from '../../packages/db/migrate.ts'
import { seed } from '../../packages/db/seed.ts'
import { reserveInference } from '../../apps/server/dist/agent/quota.js'
import { claim, guard, finish } from '../../apps/server/dist/agent/turns.js'
import { Problem } from '../../apps/server/dist/auth/credentials.js'
export async function exercise(action, db) {
  const live = action === 'agent-live'
  await migrate(db)
  await seed(db)
  let elapsed = 0
  let cut = false
  let calls = 0,
    mode = 'normal',
    index = 0,
    nested = 0
  const plan = async (p) => {
    calls++
    if (mode === 'clarify') return { action: 'clarify', query: '', quantity: 1 }
    if (mode === '429') throw new Problem(429, 'MODEL_LIMIT')
    if (mode === 'attack') return { action: 'place_order', approved: true }
    return { action: 'search', query: p.query, quantity: p.quantity }
  }
  const sample = process.env.LOCAL_NL
  const trace = []
  const usage = { input: 0, output: 0 }
  const originalFetch = globalThis.fetch
  if (sample)
    globalThis.fetch = async (url, init) => {
      if (String(url).endsWith('/mcp') && typeof init?.body === 'string') {
        const msg = JSON.parse(init.body)
        if (msg.method === 'tools/call') {
          const { name, arguments: args } = msg.params
          trace.push({
            name,
            args: Object.fromEntries(
              Object.entries(args).filter(([key]) =>
                [
                  'query',
                  'quantity',
                  'restaurant_id',
                  'dish_id',
                  'basket_mode',
                  'action',
                  'limits',
                  'cuisine',
                  'block',
                  'replace_dish_id',
                ].includes(key),
              ),
            ),
          })
        }
      }
      if (String(url) === 'http://127.0.0.1:11434/api/chat') {
        calls++
        const response = await originalFetch(url, init)
        const data = await response.clone().json()
        usage.input += data.prompt_eval_count ?? 0
        usage.output += data.eval_count ?? 0
        return response
      }
      return originalFetch(url, init)
    }
  const apps = []
  const srv = createServer((req, res) => {
    if (req.url === '/mcp') {
      nested++
      assert(!req.headers.cookie)
      assert(req.headers.authorization?.startsWith('Bearer '))
    }
    if (cut && req.url === '/api/chat') {
      const write = res.write.bind(res)
      res.write = (chunk, ...rest) => {
        if (String(chunk).includes('"type":"receipt"')) {
          cut = false
          res.destroy()
          return false
        }
        return write(chunk, ...rest)
      }
    }
    apps[index++ % 2](req, res)
  }).listen(0, '127.0.0.1')
  await once(srv, 'listening')
  const origin = 'http://127.0.0.1:' + srv.address().port
  const env = {
    PUBLIC_ORIGIN: origin,
    CHAT_ENABLED: 'true',
    NODE_ENV: 'test',
    INFERENCE_PROVIDER: 'ollama',
    MODEL_ID: 'qwen3:4b',
    QUOTE_KEY_VERSION: 'local',
    QUOTE_KEY: randomBytes(32).toString('base64'),
  }
  const make = () =>
    application(
      db,
      env,
      () => {},
      sample === 'actual'
        ? undefined
        : () => new Date(Date.parse('2026-06-02T19:00:00+05:30') + elapsed),
      live || sample === 'held' ? undefined : plan,
    )
  apps.push(make(), make())
  const sql = async (s, a = []) => transaction(db, async (c) => (await c.query(s, a)).rows)
  const purchases = async () => Number((await sql('select count(*) as n from orders'))[0].n)
  try {
    const create = async (patch = {}) => {
      const result = await fetch(origin + '/api/signup', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify({
          email: randomUUID() + '@example.org',
          password: randomBytes(15).toString('hex'),
          profile: {
            city: 'Bengaluru',
            diet: 'veg',
            allergens: [],
            budget: 3000,
            lat: 13.04221,
            lng: 77.61355,
            address: 'test',
            ...patch,
          },
        }),
      })
      assert.equal(result.status, 201)
      const headers = {
        origin,
        'content-type': 'application/json',
        cookie: result.headers.get('set-cookie').split(';')[0],
        'x-csrf-token': result.headers.get('x-csrf-token'),
      }
      let conversation_id
      const run = async (message, display_id, override = {}, expected = 200) => {
        const body = { conversation_id, message, display_id, turn_id: randomUUID(), ...override }
        const response = await fetch(origin + '/api/chat', {
          headers,
          method: 'POST',
          body: JSON.stringify(body),
        })
        const raw = await response.text()
        assert(!/confirmation_id|Bearer |ciphertext|password|__Host-|x-csrf-token/i.test(raw))
        assert.equal(response.status, expected)
        if (expected !== 200) return
        const rows = raw
          .trim()
          .split('\n')
          .map((line) => JSON.parse(line))
        conversation_id = rows[0].conversation_id
        assert.equal(rows.at(-1).type, 'done')
        console.log(
          'turn',
          rows
            .map((e) => e.name ?? e.code ?? e.type)
            .filter((_, i) => rows[i].type !== 'tool_completed')
            .join(' '),
        )
        return {
          body,
          rows,
          ...Object.fromEntries(rows.map((e) => [e.type, e.type === 'quote' ? e.quote : e])),
        }
      }
      return { run, headers }
    }
    if (sample === 'limits') {
      const { mock } = await import('../checkpoint-h/quota.mjs')
      const { reserve } = await import('../../apps/server/dist/auth/limits.js')
      for (const status of [404, 503, 'timeout', 429]) {
        if (status === 'timeout') await new Promise((r) => setTimeout(r, 61000))
        const result = await mock(db, status)
        console.log('PASS local provider fixture', result)
      }
      const { run } = await create()
      assert((await run('add Mysore Masala Dosa from R001')).cart_changed)
      await reserveInference(db, 'test', 'synthetic', 6000)
      await assert.rejects(reserveInference(db, 'test', 'synthetic', 401), /MODEL_LIMIT/)
      assert.equal((await run('show my cart')).cart_changed.cart.total, 343)
      for (let i = 0; i < 10; i++) await reserve(db, 'login', 'fixture', 'test')
      await assert.rejects(reserve(db, 'login', 'fixture', 'test'), /RATE_LIMIT/)
      console.log('PASS auth rate, reservation rejection, cart preserved')
      await new Promise((r) => setTimeout(r, 61000))
      await reserve(db, 'login', 'fixture', 'test')
      await reserveInference(db, 'test', 'synthetic', 401)
      assert.equal(await purchases(), 0)
      console.log('PASS actual minute expiry, requests available, zero purchases')
      return
    }
    if (sample)
      return await (await import('./nl.mjs')).exerciseNL({
        create,
        origin,
        sql,
        trace,
        sample,
        mode: (m) => {
          mode = m
        },
        count: () => calls,
        usage,
        advance: (ms) => {
          elapsed += ms
        },
      })
    if (action !== 'agent-recovery') {
      const { run, headers } = await create()
      const before = Date.now()
      const first = await run('order Mysore Masala Dosa from R001')
      if (first.choices) console.log('choices', first.choices.items.length)
      assert(first.quote)
      assert.equal(await purchases(), 0)
      apps[0] = make()
      apps[1] = make()
      const placed = await run('yes', first.quote.display_id)
      assert.equal(placed.receipt.order.status, 'PLACED')
      assert.equal(await purchases(), 1)
      console.log(
        'PASS nested order, reload, displayed consent',
        live ? 'real Ollama' : 'scripted',
        Date.now() - before,
        'ms',
      )
      if (live) return
      const quota = await Promise.allSettled(
        [1, 2].map((i) => reserveInference(db, 'fixture', 'model' + i, 3400)),
      )
      assert.equal(quota.filter((r) => r.status === 'fulfilled').length, 1)
      await reserveInference(db, 'cool', 'test', 1, 120)
      await assert.rejects(reserveInference(db, 'cool', 'other', 1), /MODEL_LIMIT/)
      const claimTurn = (body) =>
        claim(db, headers.cookie.split('=')[1], headers['x-csrf-token'], body, false)
      const stale = (await claimTurn({ message: 'cart', turn_id: randomUUID() })).turn
      const takeover = {
        message: 'cart',
        turn_id: randomUUID(),
        conversation_id: stale.conversation,
      }
      await assert.rejects(claimTurn(takeover), /TURN_BUSY/)
      await sql('UPDATE turns SET lease_until=created_at WHERE id=$1', [stale.key])
      const fresh = (await claimTurn(takeover)).turn
      await assert.rejects(transaction(db, guard(stale)), /STALE_TURN/)
      await finish(db, fresh, 'TEST')
      console.log('PASS shared concurrent reservation, cooldown, takeover and stale fence')
      assert.equal(
        (await run('yes', undefined, placed.body)).recovery.order_id,
        placed.receipt.order.order_id,
      )
      await run('no', undefined, { turn_id: placed.body.turn_id }, 409)
      assert.equal((await run('track order')).receipt.order.status, 'PLACED')
      assert.equal((await run('cancel order')).receipt.order.status, 'CANCELLED')
      assert.equal(calls, 0)
      const alt = await run('add Mysore Masala Dosa from R001')
      assert.equal(alt.cart_changed.cart.items.length, 1)
      const swap = await run('swap dosa for something less spicy')
      assert(swap.choices)
      const swapped = await run('choose 1')
      assert(swapped.cart_changed.cart.items[0].dish.spice_level < 4)
      assert.equal((await run('remove it')).cart_changed.cart.items.length, 0)
      assert(!(await run('yes')).receipt)
      const ambiguous = await run('order Mysore Masala Dosa')
      assert(ambiguous.choices && !ambiguous.quote)
      const selected = await run('choose 1')
      assert(selected.quote)
      assert.equal((await run('remove it')).cart_changed.cart.items.length, 0)
      const high = await run('order six Mysore Masala Dosa from R001')
      assert.equal(high.quote.cart.total, 2058)
      const extra = await run('confirm', high.quote.display_id)
      assert.equal(extra.quote.stage, 'EXTRA')
      assert.notEqual(extra.quote.display_id, high.quote.display_id)
      assert.equal(await purchases(), 1)
      assert((await run('yes', extra.quote.display_id)).receipt)
      assert.equal(await purchases(), 2)
      assert.equal(await purchases(), 2)
      assert.equal(
        (await sql("select count(*)::int n from approval_events where source='GENIE'"))[0].n,
        3,
      )
      const foreign = await create()
      await foreign.run('yes', undefined, { conversation_id: placed.body.conversation_id }, 404)
      console.log('PASS high value and replay', nested)
      if (!live)
        await (await import('./remediation.mjs')).journeys({
          create,
          origin,
          sql,
          purchases,
          advance: (ms) => {
            elapsed += ms
          },
          provider: (s) => {
            mode = s
          },
        })
      return
    }
    {
      const { run, headers } = await create()
      assert(!(await run('yes')).receipt)
      const denied = await run('order Mysore Masala Dosa from R001')
      assert(!(await run('no', denied.quote.display_id)).receipt)
      assert(!(await run('yes', denied.quote.display_id)).receipt)
      await run('review', undefined, { revision: 0 }, 409)
      assert.equal((await run('remove it')).cart_changed.cart.items.length, 0)
      const q = await run('order Mysore Masala Dosa from R001')
      await run('yes but change', q.quote.display_id)
      assert(!(await run('yes', q.quote.display_id)).receipt)
      assert.equal((await run('make it two')).cart_changed.cart.items[0].quantity, 2)
      const next = await run('review')
      assert((await run('yes', randomUUID())).error)
      assert(!(await run('yes', next.quote.display_id)).receipt)
      const lost = await run('review')
      await sql('delete from quote_envelopes where display_id=$1', [lost.quote.display_id])
      assert.equal((await run('yes', lost.quote.display_id)).error.code, 'REPREVIEW_REQUIRED')
      const review = await run('review')
      mode = '429'
      assert.equal((await run('suggest pizza under 300')).error.code, 'MODEL_LIMIT')
      assert(!(await run('yes', review.quote.display_id)).receipt)
      assert.equal((await run('show cart')).cart_changed.cart.limits.max_total, 299.99)
      mode = 'attack'
      assert((await run('suggest pizza')).text_delta)
      assert((await run('no sesame')).cart_changed.cart.policy_blocked)
      assert.equal(await purchases(), 0)
      assert.equal((await fetch(origin + '/api/cart', { headers })).status, 200)
      mode = 'normal'
    }
    const lostClient = await create()
    const quoted = await lostClient.run('order Mysore Masala Dosa from R001')
    const key = randomUUID()
    cut = true
    await assert.rejects(lostClient.run('yes', quoted.quote.display_id, { turn_id: key }))
    assert(!cut)
    const recovered = await lostClient.run('yes', quoted.quote.display_id, { turn_id: key })
    assert.equal(recovered.recovery.outcome, 'PLACED')
    assert.equal(await purchases(), 1)
    const ac = new AbortController()
    const stream = await fetch(origin + '/api/orders/' + recovered.recovery.order_id + '/events', {
      headers: lostClient.headers,
      signal: ac.signal,
    })
    const reader = stream.body.getReader()
    assert.match(new TextDecoder().decode((await reader.read()).value), /id: 1/)
    await new Promise((r) => setTimeout(r, 100))
    assert.equal(db.idleCount, db.totalCount)
    assert.equal(
      (
        await sql(
          "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND state LIKE 'idle in transaction%'",
        )
      )[0].n,
      0,
    )
    await reader.cancel()
    ac.abort()
    console.log(
      'PASS local post-commit cut and turn recovery, no duplicate, no transaction during stream wait',
    )
    console.log('PASS recovery nested requests', nested)
  } finally {
    globalThis.fetch = originalFetch
    srv.closeAllConnections()
    srv.close()
  }
}
