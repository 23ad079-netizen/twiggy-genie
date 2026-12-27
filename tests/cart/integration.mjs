import { once } from 'node:events'
import { fork } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { Cart } from '@twiggy/contracts'
import { transaction } from '../../packages/db/pool.ts'
import { migrate } from '../../packages/db/migrate.ts'
import { seed } from '../../packages/db/seed.ts'
import { application } from '../../apps/server/dist/app.js'
import { digest } from '../../apps/server/dist/auth/credentials.js'
import { internalGrant, resolveGrant } from '../../apps/server/dist/auth/grants.js'
import { editCart } from '../../apps/server/dist/commerce/cart.js'

const origin = 'http://127.0.0.1:3000'
const clock = () => new Date('2026-06-02T19:00:00+05:30')
const root = '/api/cart'
const add = { dish_id: 'D0001' }
export async function exercise(action, db) {
  await migrate(db)
  await seed(db)
  const logs = []
  const server = application(
    db,
    { PUBLIC_ORIGIN: origin, NODE_ENV: 'test' },
    (x) => logs.push(x),
    clock,
  ).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`
  const q = (sql, args = []) => transaction(db, async (c) => (await c.query(sql, args)).rows)
  const one = async (...args) => (await q(...args))[0]
  const database = (await one('SELECT current_database() name')).name
  let passed = 0
  const ok = (label) => console.log('PASS', ++passed, label)
  async function call(headers, path, body, status = 200) {
    const r = await fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { origin, 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
    const data = r.status === 204 ? null : await r.json()
    if (status !== null && r.status !== status)
      console.log('Unexpected response', path, r.status, data?.error?.code, 'expected', status)
    if (status !== null) assert.equal(r.status, status)
    assert.equal(r.headers.get('cache-control'), 'no-store')
    if (r.status >= 400) assert(data.error.code && data.request_id)
    if (r.status === 200 && path.startsWith(root)) Cart.parse(data)
    return { r, data }
  }
  async function signup(diet = 'veg', budget = 100000, allergens = []) {
    const { data, r } = await call(
      {},
      '/api/signup',
      {
        email: `${randomUUID()}@example.org`,
        password: randomBytes(22).toString('hex'),
        profile: {
          diet,
          allergens,
          budget,
          city: 'Bengaluru',
          lat: 13.04221,
          lng: 77.61355,
          address: 'never expose this delivery address',
        },
      },
      201,
    )
    const cookie = r.headers.get('set-cookie').split(';')[0]
    const headers = { cookie, 'x-csrf-token': r.headers.get('x-csrf-token') }
    return {
      id: data.user_id,
      headers,
      raw: cookie.split('=')[1],
      get: async (path = root) => (await call(headers, path)).data,
      edit: async (input, status = 200, key) =>
        (
          await call(
            { ...headers, ...(key ? { 'Idempotency-Key': key } : {}) },
            `${root}/items`,
            input,
            status,
          )
        ).data,
    }
  }
  async function snapshot(a, key) {
    const cart = await one(
      `SELECT version::int,policy_revision::int,policy_blocked,constraints,restaurant_id,state FROM carts WHERE user_id=$1 AND state='ACTIVE'`,
      [a.id],
    )
    const lines = await q(
      "SELECT dish_id,quantity,observed_price FROM cart_items JOIN carts ON carts.id=cart_id WHERE user_id=$1 AND state='ACTIVE' ORDER BY dish_id",
      [a.id],
    )
    const quotes = await q('SELECT state FROM confirmations WHERE user_id=$1 ORDER BY created_at', [
      a.id,
    ])
    const receipts = await q(
      'SELECT outcome,before_version::int,merged_version::int,result_version::int,edit_context FROM requests WHERE user_id=$1 AND key=$2',
      [a.id, key ?? 'none'],
    )
    return { cart, lines, quotes, receipts }
  }
  const interrupt = async (a, input) => {
    const child = fork(new URL('./interruption.mjs', import.meta.url), [], { silent: true })
    const done = once(child, 'exit', { signal: AbortSignal.timeout(20000) })
    child.send({ database, raw: a.raw, input })
    assert.equal((await done)[0], 75)
  }
  try {
    if (action === 'cart') {
      const a = await signup()
      const empty = await a.get()
      assert(
        !empty.cart_id &&
          !empty.items.length &&
          empty.version === 0 &&
          empty.total === 0 &&
          empty.eta_minutes === null,
      )
      assert.equal((await snapshot(a)).cart, undefined)
      await call({}, root, undefined, 401)
      await call({ cookie: a.headers.cookie }, `${root}/items`, add, 403)
      for (const field of [
        'user_id',
        'cart_id',
        'approved',
        'price',
        'total',
        'owner',
        'policy_blocked',
      ])
        await a.edit({ ...add, [field]: 1 }, 400)
      await a.edit({ ...add, request_id: randomUUID() }, 400, randomUUID())
      await a.edit(add, 400, 'not-a-uuid')
      assert.equal((await snapshot(a)).cart, undefined)
      ok('empty read, unauthorized access, missing CSRF and forged fields')
      const projected = (
        await a.get('/api/restaurants?query=Mysore+Masala+Dosa&quantity=2')
      ).restaurants.find((x) => x.restaurant.restaurant_id === 'R001')
      assert.equal(projected.best_match.dish_id, add.dish_id)
      const initial = await a.edit(add)
      const pair = await a.edit(add)
      assert.equal(initial.cart_id, pair.cart_id)
      assert.equal(pair.items[0].quantity, 2)
      assert.equal(pair.total, 686)
      assert.equal(pair.total, projected.projected_total)
      assert.equal(pair.eta_minutes, projected.projected_eta_minutes)
      assert.equal(pair.eta_minutes, 10)
      const menu = (await a.get('/api/restaurants/R001/menu?quantity=2')).dishes[0]
      assert.equal(menu.eta_minutes, pair.eta_minutes)
      assert.match(menu.summary, /686.00/)
      console.log(
        'A',
        JSON.stringify({
          projected: [projected.projected_total, projected.projected_eta_minutes],
          actual: [pair.total, pair.eta_minutes],
          rows: await snapshot(a),
        }),
      )
      ok('two portions, live search, menu, cart and persisted observed price agree')
      const swap = await a.edit({
        action: 'swap',
        replace_dish_id: 'D0001',
        dish_id: 'D0003',
        cart_version: 2,
      })
      assert.equal(swap.items[0].quantity, 2)
      const set = await a.edit({ action: 'set', dish_id: 'D0003', quantity: 99, cart_version: 3 })
      assert.equal(set.total, 33957)
      await a.edit({ dish_id: 'D0003' }, 422)
      await a.edit({ dish_id: 'D0151' }, 409)
      await a.edit({ action: 'replace_cart', dish_id: 'D0002', cart_version: 4 }, 422)
      assert.deepEqual((await a.get()).items, set.items)
      const replaced = await a.edit({
        action: 'replace_cart',
        dish_id: 'D0151',
        quantity: 2,
        cart_version: 4,
      })
      assert.equal(replaced.cart_id, initial.cart_id)
      assert.equal(replaced.restaurant_id, 'R007')
      assert.equal(replaced.total, 296)
      await a.edit({ action: 'remove', dish_id: 'D0151', cart_version: 4 }, 409)
      await q("UPDATE dishes SET available=false WHERE id='D0151'")
      const removed = await a.edit({ action: 'remove', dish_id: 'D0151', cart_version: 5 })
      assert.equal(removed.restaurant_id, null)
      assert.equal(removed.cart_id, initial.cart_id)
      ok(
        'swap inheritance, set 99, merged overflow, safe explicit replacement, stale removal and unavailable removal',
      )
      const b = await signup()
      const k = randomUUID()
      const [first, second] = await Promise.all([
        b.edit({ ...add, request_id: k }),
        b.edit({ ...add, quantity: 1, action: 'add' }, 200, k),
      ])
      const rows = await snapshot(b, k)
      assert.equal(first.applied_version, 1)
      assert.equal(second.applied_version, 1)
      assert.equal(rows.cart.version, 1)
      assert.equal(rows.lines[0].quantity, 1)
      assert.equal(rows.receipts.length, 1)
      assert.equal(rows.receipts[0].outcome, 'DONE')
      assert.equal(rows.receipts[0].result_version, 1)
      console.log('C', JSON.stringify(rows))
      await b.edit({ ...add, quantity: 2 }, 409, k)
      const other = await a.edit(add, 200, k)
      assert.equal(other.version, 7)
      assert.equal((await b.get()).items[0].quantity, 1)
      const later = await b.edit(add)
      const replay = await b.edit(add, 200, k)
      assert.equal(replay.version, later.version)
      assert.equal(replay.items[0].quantity, 2)
      assert.equal(replay.applied_version, 1)
      ok(
        'concurrent equivalent key, lost response replay, changed payload and cross-user isolation',
      )
      const tabs = await Promise.all(
        [3, 4].map((quantity) =>
          call(
            b.headers,
            `${root}/items`,
            { action: 'set', ...add, quantity, cart_version: 2 },
            null,
          ),
        ),
      )
      assert.deepEqual(tabs.map((x) => x.r.status).sort(), [200, 409])
      const identical = await signup()
      const same = { ...add, request_id: randomUUID() }
      await Promise.all([identical.edit(same), identical.edit(same)])
      const duplicateState = await snapshot(identical, same.request_id)
      assert.equal(duplicateState.lines[0].quantity, 1)
      assert.equal(duplicateState.cart.version, 1)
      assert.equal(duplicateState.receipts.length, 1)
      assert.equal(duplicateState.receipts[0].outcome, 'DONE')
      console.log('C identical', JSON.stringify(duplicateState))
      const race = await signup()
      const concurrent = await Promise.all(
        [1, 2].map(() => call(race.headers, `${root}/items`, add, null)),
      )
      assert(concurrent.every((x) => [200, 409].includes(x.r.status)))
      const count = concurrent.filter((x) => x.r.status === 200).length
      assert(count > 0)
      assert.equal(
        (
          await one("SELECT count(*)::int n FROM carts WHERE state='ACTIVE' AND user_id=$1", [
            race.id,
          ])
        ).n,
        1,
      )
      assert.equal((await race.get()).items[0].quantity, count)
      ok('two tabs with same version and simultaneous unkeyed cart creation')
      const fault = await signup()
      const onceOnly = { ...add, limits: { max_total: 800 }, request_id: randomUUID() }
      await q(
        "CREATE FUNCTION fail_receipt() RETURNS trigger LANGUAGE plpgsql AS $fault$ BEGIN RAISE EXCEPTION 'controlled fault'; END $fault$; CREATE TRIGGER stop_completion BEFORE UPDATE ON requests FOR EACH ROW WHEN (NEW.outcome='DONE') EXECUTE FUNCTION fail_receipt()",
      )
      await fault.edit(onceOnly, 503)
      const failed = await snapshot(fault, onceOnly.request_id)
      assert.equal(failed.cart.version, 1)
      assert.equal(failed.cart.constraints.max_total, 80000)
      assert.equal(failed.lines.length, 0)
      assert.equal(failed.receipts[0].outcome, 'PENDING')
      await q('DROP TRIGGER stop_completion ON requests')
      await fault.edit(onceOnly)
      assert.equal((await fault.edit(onceOnly)).items[0].quantity, 1)
      ok('receipt completion fault rolls B back, preserves A and resumes once')
      const d = await signup()
      const edit = {
        ...add,
        limits: { max_total: 700, allergens: ['peanuts'] },
        request_id: randomUUID(),
      }
      await interrupt(d, edit)
      const pending = await snapshot(d, edit.request_id)
      assert.equal(pending.cart.constraints.max_total, 70000)
      assert.equal(pending.cart.policy_revision, 1)
      assert.equal(pending.receipts[0].outcome, 'PENDING')
      assert(!pending.lines.length)
      const complete = await d.edit(edit)
      assert.equal(complete.applied_version, 2)
      await d.edit(edit)
      const finished = await snapshot(d, edit.request_id)
      assert.equal(finished.lines[0].quantity, 1)
      assert.equal(finished.receipts[0].outcome, 'DONE')
      assert.deepEqual(finished.cart.constraints, pending.cart.constraints)
      console.log('D', JSON.stringify({ pending, finished }))
      const abandoned = { ...add, request_id: randomUUID() }
      await interrupt(d, abandoned)
      await call(
        d.headers,
        '/api/shopping-session/end',
        { confirmed: true, cart_id: complete.cart_id, cart_version: complete.version },
        204,
      )
      await d.edit(abandoned, 409)
      const fresh = await d.edit({ dish_id: 'D0005' })
      await d.edit(abandoned, 409)
      assert.deepEqual((await d.get()).items, fresh.items)
      const oldReplay = await d.edit(edit)
      assert.equal(oldReplay.cart_id, fresh.cart_id)
      assert.equal(oldReplay.applied_version, 2)
      ok(
        'crash after A, recovery in independent server process, inactive target refusal and completed replay',
      )
      const late = { ...add, request_id: randomUUID() }
      await interrupt(d, late)
      const changed = await d.edit({ action: 'restrict', limits: { max_total: 400 } })
      await d.edit(late, 409)
      assert.deepEqual((await d.get()).items, changed.items)
      ok('intervening policy revision fences pending mutation')
      const rejectedKey = randomUUID()
      await q("UPDATE dishes SET available=false WHERE id='D0001'")
      await d.edit(
        { ...add, action: 'replace_cart', cart_version: changed.version },
        422,
        rejectedKey,
      )
      await q("UPDATE dishes SET available=true WHERE id='D0001'")
      await d.edit(
        { ...add, action: 'replace_cart', cart_version: changed.version },
        422,
        rejectedKey,
      )
      assert.equal((await snapshot(d, rejectedKey)).receipts[0].outcome, 'REJECTED:422:UNAVAILABLE')
      ok('business rejection remains final after availability changes')
      const grant = await internalGrant(db, a.raw)
      const internal = { authorization: `Bearer ${grant.token}` }
      assert.equal((await call(internal, root)).data.cart_id, other.cart_id)
      await call(internal, `${root}/items`, add)
      const external = (await call(a.headers, '/api/mcp-token', {})).data
      await call({ authorization: `Bearer ${external.token}` }, root, undefined, 403)
      await q("UPDATE grants SET expires_at=created_at+interval '1 microsecond' WHERE digest=$1", [
        digest(a.raw),
      ])
      await call(a.headers, root, undefined, 401)
      await call(internal, root, undefined, 401)
      await call(b.headers, '/api/logout', {}, 204)
      await call(b.headers, `${root}/items`, add, 401)
      ok('internal GENIE access, wrong audience, expired parent and revoked session')
    } else {
      const a = await signup()
      const restricted = await a.edit({
        action: 'restrict',
        limits: { max_total: 1000, diet: 'veg' },
      })
      assert(
        !restricted.restaurant_id &&
          restricted.cart_id &&
          restricted.policy_revision === 1 &&
          restricted.version === 1,
      )
      const current = await a.edit({ dish_id: 'D0003' })
      await q(
        "INSERT INTO confirmations(user_id,cart_id,cart_version,profile_revision,policy_revision,snapshot,digest,stage,state,expires_at) VALUES($1,$2,2,0,1,'{}',$3,'FINAL','LIVE',clock_timestamp()+interval '5 minutes')",
        [a.id, current.cart_id, randomBytes(32)],
      )
      const key = randomUUID()
      const before = await snapshot(a, key)
      await a.edit(
        {
          action: 'swap',
          replace_dish_id: 'D0003',
          dish_id: 'D9999',
          cart_version: 2,
          limits: { allergens: ['tree nuts'] },
          request_id: key,
        },
        422,
      )
      const after = await snapshot(a, key)
      assert.equal(after.receipts[0].outcome, 'REJECTED:422:UNKNOWN_DISH')
      assert.deepEqual(before.lines, after.lines)
      assert.equal(before.quotes[0].state, 'LIVE')
      assert.equal(after.quotes[0].state, 'VOID')
      assert.equal(after.cart.version, 3)
      assert.equal(after.cart.policy_revision, 2)
      assert.deepEqual(after.cart.constraints.allergens, ['tree_nut'])
      assert((await a.get()).blockers.includes('ALLERGEN'))
      console.log('B', JSON.stringify({ before, after }))
      ok('policy-only creation and independent allergen commit on invalid swap')
      await a.edit(
        {
          action: 'set',
          dish_id: 'D0003',
          cart_version: 2,
          quantity: 1,
          limits: { max_total: 600 },
        },
        409,
      )
      assert.equal((await a.get()).limits.max_total, 600)
      await a.edit({ dish_id: 'D9999', limits: { max_eta_minutes: 30 } }, 422)
      assert.equal((await a.get()).limits.max_eta_minutes, 30)
      const stable = await snapshot(a)
      await a.edit({ ...add, limits: { max_eta_minutes: 2147483648 } }, 400)
      await a.edit({ ...add, limits: { max_total: 1.001, diet: 'jain' } }, 400)
      await a.edit({ ...add, limits: { max_total: 400, owner: a.id } }, 400)
      assert.deepEqual(await snapshot(a), stable)
      const restored = await a.edit({
        action: 'swap',
        replace_dish_id: 'D0003',
        dish_id: 'D0001',
        cart_version: stable.cart.version,
      })
      assert.equal(restored.blockers.length, 0)
      await a.edit(
        {
          action: 'replace_cart',
          dish_id: 'D0151',
          cart_version: restored.version,
          limits: { max_total: 6000, allergens: [] },
        },
        422,
      )
      assert.deepEqual((await a.get()).items, restored.items)
      ok(
        'stale and invalid edits retain limits, invalid envelope writes nothing, restorative swap and unsafe replacement',
      )
      const unknown = await a.edit({
        action: 'restrict',
        limits: { allergens: ['unresolved nut'] },
      })
      assert(unknown.policy_blocked && unknown.limits.allergens.includes('unresolved nut'))
      await a.edit(add, 422)
      await a.edit({ action: 'restrict', resolve_block: true, limits: { max_total: 900 } }, 422)
      await a.edit({ action: 'restrict', resolve_block: true, limits: { allergens: [] } }, 422)
      const resolved = await a.edit({
        action: 'restrict',
        resolve_block: true,
        limits: { allergens: ['peanuts'], diet: 'nonveg', max_total: 900 },
      })
      assert.deepEqual(resolved.limits.allergens, ['peanut', 'tree_nut'])
      assert(
        !resolved.policy_blocked &&
          resolved.limits.diet === 'veg' &&
          resolved.limits.max_total === 600,
      )
      const blocked = await a.edit({ action: 'restrict', block: true })
      await a.edit({ action: 'restrict', resolve_block: true }, 400)
      assert((await a.get()).policy_blocked)
      const empty = await a.edit({ ...add, action: 'remove', cart_version: blocked.version })
      assert(empty.policy_blocked && empty.limits.max_total === 600)
      ok(
        'unknown exclusion, explicit block, invalid resolution, strict union, removal without resetting limits',
      )
      const b = await signup()
      await b.edit(add)
      await b.edit({ action: 'restrict', limits: { diet: 'jain' } })
      assert((await b.get()).blockers.includes('DIET'))
      await b.edit({ action: 'set', ...add, quantity: 1, cart_version: 2 }, 422)
      await b.edit({ action: 'swap', dish_id: 'D0003', replace_dish_id: 'D0001', cart_version: 2 })
      for (const diet of ['veg', 'jain', 'eggetarian', 'nonveg']) {
        const s = await signup(diet)
        await s.edit({ dish_id: 'D0002' }, diet === 'nonveg' ? 200 : 422)
      }
      ok('new diet blocks old line, restorative swap and four authenticated diets')
      const c = await signup()
      assert((await c.get('/api/restaurants?query=Mysore+Masala+Dosa')).restaurants.length)
      await q("UPDATE restaurants SET is_open=false WHERE id='R001'")
      await c.edit(add, 422)
      await q("UPDATE restaurants SET is_open=true WHERE id='R001'")
      await q("UPDATE dishes SET available=false WHERE id='D0001'")
      await c.edit(add, 422)
      await q("UPDATE dishes SET available=true WHERE id='D0001'")
      await c.edit(add)
      await q("UPDATE dishes SET price=price+100 WHERE id='D0001'")
      const previous = await snapshot(c)
      const live = await c.get()
      assert.equal(live.total, 344)
      assert(live.blockers.includes('PRICE_CHANGED'))
      assert.equal(previous.lines[0].observed_price, 34300)
      assert.deepEqual(await snapshot(c), previous)
      await c.edit(add, 422)
      const repriced = await c.edit({ ...add, action: 'set', quantity: 1, cart_version: 1 })
      assert.equal(repriced.total, 344)
      assert.equal(repriced.blockers.length, 0)
      assert.equal((await snapshot(c)).lines[0].observed_price, 34400)
      await q("UPDATE restaurants SET is_open=false WHERE id='R001'")
      await c.edit({ ...add, action: 'remove', cart_version: 2 })
      await q("UPDATE restaurants SET is_open=true WHERE id='R001'")
      ok('closure, stock loss, live price discrepancy, set acknowledgement and closed-line removal')
      const cap = await signup('veg', 688)
      await cap.edit({ ...add, quantity: 2 })
      await cap.edit(add, 422)
      await cap.edit({ action: 'restrict', limits: { max_total: 687.99 } })
      assert((await cap.get()).blockers.includes('BUDGET'))
      await cap.edit({ ...add, action: 'set', quantity: 1, cart_version: 2 })
      await cap.edit({ dish_id: 'D0005', limits: { max_eta_minutes: 29 } }, 422)
      await cap.edit({ dish_id: 'D0004', limits: { max_eta_minutes: 18 } })
      const full = await cap.get()
      assert.equal(full.total, 630)
      assert.equal(full.eta_minutes, 18)
      await cap.edit({ action: 'restrict', limits: { max_eta_minutes: 17 } })
      assert((await cap.get()).blockers.includes('ETA'))
      ok('inclusive cap, under by one paisa, whole basket maximum prep and ETA boundary')
      const inaccessible = (
        await call({}, '/api/eval/token', {
          diet: 'veg',
          budget: 500,
          allergens: [],
          city: 'Outside',
        })
      ).data
      await assert.rejects(
        editCart(db, (x) => resolveGrant(x, inaccessible.token, 'MCP'), add, clock),
        (e) => e.status === 422,
      )
      await q("UPDATE dishes SET price=2147483647 WHERE id='D0005'")
      const overflow = await signup()
      await overflow.edit({ dish_id: 'D0005', quantity: 2 }, 422)
      assert.equal((await overflow.get()).items.length, 0)
      ok('unsupported location cannot use zero ETA and overflow rolls back')
    }
    for (const row of logs) assert.deepEqual(Object.keys(row).sort(), ['request_id', 'status'])
    assert(logs.length)
    ok('HTTP logging restricted to generated request IDs and status')
    console.log(action, 'groups passed', passed)
  } finally {
    server.closeAllConnections()
    server.close()
  }
}
