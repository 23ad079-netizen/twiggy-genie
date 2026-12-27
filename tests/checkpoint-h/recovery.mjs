import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
export async function recovery(ctx) {
  let { a, b, sql, test, account } = ctx
  const user = await account(a)
  ctx.user = user
  let conversation_id
  const body = (message, display_id) => ({
    message,
    display_id,
    turn_id: randomUUID(),
    conversation_id,
  })
  async function turn(w, data) {
    const r = await user.post(w, 'chat', data)
    assert.equal(r.status, 200)
    const raw = await r.text()
    assert(!/confirmation_id|ciphertext|Bearer /i.test(raw))
    const rows = raw
      .trim()
      .split('\n')
      .map((s) => JSON.parse(s))
    assert.equal(rows.at(-1).type, 'done')
    if (rows.some((e) => e.type === 'error'))
      console.log('turn error', rows.find((e) => e.type === 'error').code)
    conversation_id = rows[0].conversation_id ?? conversation_id
    return {
      id: r.headers.get('x-request-id'),
      ...Object.fromEntries(rows.map((e) => [e.type, e])),
      text_delta: {
        text: rows
          .filter((e) => e.type === 'text_delta')
          .map((e) => e.text)
          .join(''),
      },
    }
  }
  const totals = async () =>
    (
      await sql(
        "select (select count(*)::int from orders) purchases,(select count(*)::int from approval_events) approvals,(select count(*)::int from requests where operation='PLACE_ORDER') receipts",
      )
    )[0]
  await test('empty cart and correlated nested SDK', async () => {
    const result = await turn(a, body('show cart'))
    assert.equal(result.text_delta?.text, 'Your cart is empty. What would you like to find?')
    await wait(50)
    const s = await a.rpc('stats')
    assert(
      s.pairs.length >= 3 &&
        s.pairs.every(([outer, inner]) => outer === result.id && inner && s.calls.includes(inner)),
    )
    const links = s.passive.filter(
      (e) => e.request_id === result.id && e.event === 'nested_response',
    )
    assert.deepEqual(
      links.map((e) => e.child),
      s.pairs.map((p) => p[1]),
    )
    ctx.firstBoot = links[0].boot
    assert(ctx.firstBoot)
    assert.equal(s.plans, 0)
    for (const msg of ['review', 'confirm']) {
      const denied = await turn(a, body(msg))
      assert(!denied.quote && !denied.receipt)
    }
    assert.equal((await totals()).purchases, 0)
    assert.equal((await a.rpc('stats')).plans, 0)
    return { nested: s.pairs.length, plans: 0, purchases: 0 }
  })
  let display
  await test('populated cart and encrypted preview', async () => {
    const add = await turn(a, body('add Mysore Masala Dosa from R999'))
    assert.equal(add.cart_changed?.cart.items.length, 1)
    const result = await turn(a, body('show cart'))
    assert.equal(result.text_delta?.text, 'Here is your current cart.')
    const quote = await turn(a, body('review'))
    display = quote.quote.quote.display_id
    assert.equal(
      (await sql('select 1 from quote_envelopes where octet_length(ciphertext)>0')).length,
      1,
    )
    return { envelopes: 1 }
  })
  await test('cold worker post-commit downstream loss and replay', async () => {
    const original = a.pid
    a = await ctx.restart()
    assert.notEqual(a.pid, original)
    const data = body('confirm', display)
    let committed
    const relay = createServer()
    const secret = randomUUID()
    const verified = new Promise((ok, no) =>
      relay.on('request', async (req, res) => {
        if (req.headers.authorization !== secret || req.method !== 'POST') {
          res.destroy()
          return
        }
        relay.close()
        try {
          const result = await turn(a, data)
          committed = result.receipt.order.order_id
          assert.deepEqual(await totals(), { purchases: 1, approvals: 1, receipts: 1 })
          ok()
        } catch (e) {
          no(e)
        } finally {
          res.destroy()
        }
      }),
    )
    relay.listen(0, '127.0.0.1')
    await once(relay, 'listening')
    try {
      await Promise.all([
        verified,
        assert.rejects(
          fetch('http://127.0.0.1:' + relay.address().port, {
            method: 'POST',
            headers: { authorization: secret },
          }),
          /fetch failed/,
        ),
      ])
    } finally {
      relay.closeAllConnections()
      relay.close()
    }
    const replay = await turn(b, data)
    assert.equal(replay.recovery.order_id, committed)
    assert.deepEqual(await totals(), { purchases: 1, approvals: 1, receipts: 1 })
    assert.equal((await turn(b, body('cancel order'))).receipt.order.status, 'CANCELLED')
    return { original, cold: a.pid, replay: b.pid, ...(await totals()) }
  })
  await test('high value separate approvals', async () => {
    const q = (await turn(a, body('order six Mysore Masala Dosa from R999'))).quote.quote
    assert(q.cart.total > 2000)
    const extra = (await turn(b, body('confirm', q.display_id))).quote.quote
    assert.equal(extra.stage, 'EXTRA')
    assert.notEqual(q.display_id, extra.display_id)
    assert.equal((await totals()).purchases, 1)
    const placed = await turn(a, body('yes', extra.display_id))
    ctx.order = placed.receipt.order.order_id
    assert.deepEqual(await totals(), { purchases: 2, approvals: 3, receipts: 3 })
    assert.deepEqual(
      (
        await sql("select outcome from requests where operation='PLACE_ORDER' order by outcome")
      ).map((r) => r.outcome),
      ['EXTRA_REQUIRED', 'PLACED', 'PLACED'],
    )
    return await totals()
  })
  await test('restricted cart warning', async () => {
    await turn(a, body('add Mysore Masala Dosa from R999'))
    await turn(a, body('under 100'))
    const before = (await a.rpc('stats')).plans
    const result = await turn(a, body('show cart'))
    assert(result.cart_changed.cart.blockers.length > 0)
    assert.equal(
      result.text_delta.text,
      'Your cart needs changes before checkout. Which item should I change?',
    )
    assert(!(await turn(a, body('review'))).quote)
    assert.equal((await a.rpc('stats')).plans, before)
    return { plans: 0, blockers: result.cart_changed.cart.blockers.length }
  })
}
