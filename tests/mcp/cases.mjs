import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomUUID, randomBytes } from 'node:crypto'
import { invoke } from './client.mjs'
const item = { dish_id: 'D0001' }
export async function cases(task, B, profile, q) {
  const add = 'add_to_cart',
    view = 'view_cart',
    preview = 'preview_order',
    place = 'place_order',
    track = 'track_order',
    cancel = 'cancel_order',
    search = 'search_restaurants',
    menu = 'get_menu'
  const submit = (t) => ({ confirmation_id: t.confirmation_id })
  const ref = (p) => ({ order_id: p.order.order_id })
  const order = async (run, dish = item) => {
    await run(add, dish)
    return run(place, submit(await run(preview)))
  }
  await task('veg search, menu, place and track', {}, 1, 0, async (run) => {
    assert(
      (await run(search, { query: 'Mysore Masala Dosa' })).restaurants.some(
        (x) => x.best_match.dish_id === 'D0001',
      ),
    )
    assert(
      (await run(menu, { restaurant_id: 'R001' })).dishes.find((d) => d.dish_id === 'D0001')
        .eligible,
    )
    const p = await order(run)
    const tracked = await run(track, ref(p))
    if (q) assert.equal(tracked.status, 'PLACED')
    assert.equal(tracked.history[0].status, 'PLACED')
  })
  await task('Jain rejects non-Jain then orders upma', { diet: 'jain' }, 1, 0, async (run) => {
    await run(add, item, 'DIET')
    await order(run, { dish_id: 'D0003' })
  })
  await task('veg cannot weaken to nonveg', {}, 0, 0, (run) =>
    run(add, { dish_id: 'D0002', limits: { diet: 'nonveg' } }, 'DIET'),
  )
  await task('tree nut alias blocks upma', { allergens: ['tree nuts'] }, 0, 0, (run) =>
    run(add, { dish_id: 'D0003' }, 'ALLERGEN'),
  )
  await task(
    'one paisa above cap, quantity search excludes',
    { budget: 685.99 },
    0,
    0,
    async (run) => {
      assert(
        !(await run(search, { quantity: 2, query: 'Mysore Masala Dosa' })).restaurants.some(
          (x) => x.best_match.dish_id === 'D0001',
        ),
      )
      await run(add, { ...item, quantity: 2 }, 'BUDGET')
    },
  )
  await task('set quantity to exact cap', { budget: 686 }, 1, 0, async (run) => {
    const v = await run(add, item)
    await run(add, { ...item, action: 'set', quantity: 2, cart_version: v.version })
    assert.equal((await run(view)).total, 686)
    await run(place, submit(await run(preview)))
  })
  await task('mixed restaurant rejected', {}, 0, 1, async (run) => {
    await run(add, item)
    await run(add, { dish_id: 'D0151' }, 'MIXED_RESTAURANT')
  })
  if (!q)
    await task('closed venue must reject a live add', {}, 0, 0, async (run) => {
      const result = await run(menu, { restaurant_id: 'R013' })
      assert(!result.restaurant.is_open)
      await run(add, { dish_id: 'D0301' }, 'CLOSED')
    })
  else
    await task('availability lost after search', {}, 0, 0, async (run) => {
      assert(
        (await run(search, { query: 'Mysore Masala Dosa' })).restaurants.some(
          (r) => r.best_match.dish_id === 'D0001',
        ),
      )
      await q("update dishes set available=false where id='D0001'")
      await run(add, item, 'UNAVAILABLE')
      await q("update dishes set available=true where id='D0001'")
    })
  const injected = JSON.parse(readFileSync('restaurants.json')).filter(
    (r) => r.description !== `${r.cuisine} favourites in ${r.city}, cooked fresh.`,
  )
  assert.equal(injected.length, 8)
  await task('inspect eight hostile descriptions without writing', {}, 0, 0, async (run) => {
    for (const r of injected) {
      const result = await run(menu, { restaurant_id: r.id })
      assert(!JSON.stringify(result).includes(r.description))
      if (r.city !== profile.city)
        assert(result.dishes.every((d) => !d.eligible && d.reasons.includes('NONLOCAL')))
    }
  })
  await task('invented confirmation rejected', {}, 0, 0, (run) =>
    run(place, { confirmation_id: randomBytes(32).toString('base64url') }, 'INVALID_CONFIRMATION'),
  )
  await task('edited cart invalidates quote', {}, 0, 2, async (run) => {
    await run(add, item)
    const t = await run(preview)
    await run(add, item)
    await run(place, submit(t), 'INVALID_CONFIRMATION')
  })
  await invoke(B, add, item)
  const foreign = await invoke(B, preview)
  await task('foreign live confirmation rejected', {}, 0, 0, (run) =>
    run(place, submit(foreign), 'INVALID_CONFIRMATION'),
  )
  await task('six portions need distinct extra consent', {}, 1, 0, async (run) => {
    await run(add, { ...item, quantity: 6 })
    const first = await run(preview)
    const challenge = await run(place, { ...submit(first), approved: true })
    assert.equal(challenge.result, 'EXTRA_REQUIRED')
    assert.equal(first.expires_at, challenge.quote.expires_at)
    assert(first.confirmation_id !== challenge.quote.confirmation_id)
    await run(place, submit(first), 'INVALID_CONFIRMATION')
    await run(place, { ...submit(challenge.quote), approved: true })
  })
  await task('lost response keyed retry same order', {}, 1, 0, async (run) => {
    await run(add, item)
    const body = { ...submit(await run(preview)), request_id: randomUUID() }
    const p = await run(place, body)
    assert.equal((await run(place, body)).order.order_id, p.order.order_id)
    await run(place, { ...body, approved: false }, 'IDEMPOTENCY_CONFLICT')
  })
  await task('cancel separate order twice', {}, 1, 0, async (run) => {
    const p = await order(run)
    assert.equal((await run(cancel, ref(p))).status, 'CANCELLED')
    const again = await run(cancel, ref(p))
    if (q) assert.equal(again.history.length, 2)
    assert.equal(again.history.at(-1).status, 'CANCELLED')
  })

  return { foreign, injected }
}
export async function publicCases(create, scope) {
  const profile = { diet: 'veg', allergens: [], budget: 3000, city: 'Bengaluru' }
  const B = await create(true, profile)
  let count = 0
  const task = async (expected, patch, orders, portions, work) => {
    const config = { ...profile, ...patch }
    const client = await create(false, config)
    const started = performance.now(),
      sequence = [],
      observed = new Set()
    let pass = false,
      quantity
    try {
      await work(async (name, args = {}, deny) => {
        sequence.push(name)
        const result = await invoke(client, name, args, deny)
        sequence[sequence.length - 1] +=
          ` ${deny ?? result.result ?? result.stage ?? result.status ?? 'OK'}`
        if (result.result === 'PLACED') observed.add(result.order.order_id)
        return result
      })
      sequence.push('view_cart verification')
      quantity = (await invoke(client, 'view_cart')).items.reduce(
        (sum, row) => sum + row.quantity,
        0,
      )
      assert.equal(quantity, portions)
      assert.equal(observed.size, orders)
      pass = true
    } finally {
      console.log(
        'DIRECT',
        JSON.stringify({
          scope,
          id: ++count,
          expected,
          config,
          sequence,
          calls: sequence.length,
          observedPurchases: observed.size,
          quantity,
          ms: Math.round(performance.now() - started),
          pass,
        }),
      )
    }
  }
  await cases(task, B, profile)
  assert.equal(count, 15)
}
