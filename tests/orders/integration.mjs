import { once } from 'node:events'
import { sealQuote, recoverQuote } from '../../apps/server/dist/auth/quote-envelope.js'
import { previewOrder } from '../../apps/server/dist/commerce/preview.js'
import { placeOrder } from '../../apps/server/dist/commerce/checkout.js'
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
let ms = Date.parse('2026-06-02T19:00:00+05:30')
const clock = () => new Date(ms)
const root = '/api/cart'
const add = { dish_id: 'D0001' }
export async function exercise(action, db, connect) {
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
      method: path === '/api/profile' && body ? 'PATCH' : body === undefined ? 'GET' : 'POST',
      headers: { origin, 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
    const data = r.status === 204 ? null : await r.json()
    if (status !== null && r.status !== status)
      console.log(
        'Unexpected response',
        path.split('/').slice(0, 3).join('/'),
        r.status,
        data?.error?.code,
        'expected',
        status,
      )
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

  const path = '/api/orders'
  const second = await connect(database)
  try {
    const a = await signup(),
      b = await signup()
    const preview = async (body = {}, status = 200) =>
      (await call(a.headers, `${path}/preview`, body, status)).data
    const place = async (t, body = {}, status = 200, key, owner = a) =>
      call(
        { ...owner.headers, ...(key ? { 'Idempotency-Key': key } : {}) },
        path,
        { confirmation_id: t.confirmation_id, ...body },
        status,
      )
    const end = async () => {
      const cart = await a.get()
      if (cart.cart_id)
        await call(
          a.headers,
          '/api/shopping-session/end',
          { confirmed: true, cart_id: cart.cart_id, cart_version: cart.version },
          204,
        )
    }
    const patch = async (fields) =>
      call(a.headers, '/api/profile', {
        revision: (await a.get('/api/profile')).revision,
        ...fields,
      })
    const purchase = async () => {
      await a.edit(add)
      return (await place(await preview())).data.order.order_id
    }
    const facts = async (label, t) => {
      const result = await one(
        `SELECT c.state cart,
 (select string_agg(stage||':'||state,',' order by stage desc) from confirmations where cart_id=c.id) stages,
 (select count(distinct turn_id)::int from approval_events e join confirmations f on f.id=e.confirmation_id where f.cart_id=c.id) approvals,
 (select count(*)::int from orders where cart_id=c.id) purchases,
 (select count(*)::int from order_items i join orders o on o.id=i.order_id where o.cart_id=c.id) items,
 (select string_agg(h.status,',' order by seq) from order_status_history h join orders o on o.id=h.order_id where o.cart_id=c.id) history,
 (select string_agg(outcome,',' order by created_at) from requests where cart_id=c.id and operation='PLACE_ORDER') receipts,
 (select bool_and(f.expires_at=g.expires_at and f.snapshot->'contents'=g.snapshot->'contents') from confirmations f join confirmations g on g.id=f.prior_id where f.cart_id=c.id) linked
 FROM carts c WHERE c.id=$1`,
        [t.cart.cart_id],
      )
      if (label) console.log(label, JSON.stringify(result))
      return result
    }
    const state = async (t) =>
      (await one('select state from confirmations where digest=$1', [digest(t.confirmation_id)]))
        .state
    if (action === 'lifecycle') {
      const route = (id) => `${path}/${id}`
      const cancel = (id, status = 200) => call(a.headers, `${route(id)}/cancel`, {}, status)
      const history = async (label, id) => {
        const row = await one(
          `select o.status,extract(epoch from next_due_at-o.created_at)::float due,
 array_agg(h.status order by seq) states,array_agg(extract(epoch from occurred_at-o.created_at)::float order by seq) offsets
 from orders o join order_status_history h on o.id=h.order_id where o.id=$1 group by o.id`,
          [id],
        )
        if (label) console.log(label, JSON.stringify(row))
        return row
      }
      const expected = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']
      const id = await purchase(),
        start = ms
      for (const [delta, index] of [
        [0, 0],
        [14999, 0],
        [15000, 1],
        [44999, 1],
        [45000, 2],
        [89999, 2],
        [90000, 3],
        [149999, 3],
        [150000, 4],
        [160000, 4],
      ]) {
        ms = start + delta
        const r = await a.get(route(id))
        assert.equal(r.status, expected[index])
        assert.equal(r.can_cancel, index < 2)
        assert.deepEqual(
          r.history.map((e) => e.status),
          expected.slice(0, index + 1),
        )
        assert.equal((await history('', id)).due, [15, 45, 90, 150, null][index])
      }
      await cancel(id, 409)
      ok('all exact deadlines, preceding milliseconds, terminal stability and next_due_at')
      await call(b.headers, route(id), undefined, 404)
      await call(b.headers, `${route(id)}/cancel`, {}, 404)
      await call(b.headers, `${route(id)}/events`, undefined, 404)
      ok('foreign tracking, cancellation and stream return 404')
      const fresh = await purchase()
      assert.equal((await history('E before', fresh)).status, 'PLACED')
      ms += 151000
      const restart = application(
        second,
        { PUBLIC_ORIGIN: origin, NODE_ENV: 'test' },
        (x) => logs.push(x),
        clock,
      ).listen(0, '127.0.0.1')
      await once(restart, 'listening')
      const other = async (order) =>
        fetch(`http://127.0.0.1:${restart.address().port}${route(order)}`, { headers: a.headers })
      try {
        const cold = await other(fresh)
        assert.equal(cold.status, 200)
        assert.equal((await cold.json()).history.length, 5)
        const delivered = await history('E after', fresh)
        assert.deepEqual(delivered, {
          status: 'DELIVERED',
          due: null,
          states: expected,
          offsets: [0, 15, 45, 90, 150],
        })
        ok('independent Express invocation and pool after 151s catch up once')
        const parallel = await purchase()
        ms += 150000
        await Promise.all([
          a.get(route(parallel)),
          other(parallel).then(async (r) => assert.equal((await r.json()).history.length, 5)),
        ])
        assert.deepEqual(await history('', parallel), delivered)
        ok('independent concurrent overdue reconciliation')
        const immediate = await purchase()
        await cancel(immediate)
        await cancel(immediate)
        ms += 151000
        assert.equal((await a.get(route(immediate))).status, 'CANCELLED')
        assert.deepEqual((await history('', immediate)).states, ['PLACED', 'CANCELLED'])
        ok('PLACED cancellation is idempotent and terminal')
        for (const delay of [44999, 45000]) {
          const order = await purchase()
          assert.equal((await history(`F before ${delay}`, order)).status, 'PLACED')
          ms += delay
          await cancel(order, delay < 45000 ? 200 : 409)
          const saved = await history(`F after ${delay}`, order)
          assert.deepEqual(saved.states, [
            'PLACED',
            'ACCEPTED',
            delay < 45000 ? 'CANCELLED' : 'PREPARING',
          ])
          assert.equal(saved.due, delay < 45000 ? null : 90)
          assert.equal(saved.offsets[2], delay / 1000)
        }
        ok('ACCEPTED cancellation at 44.999 and stale PLACED denial with committed history at 45')
        const race = await purchase()
        ms += 45000
        const [tracking, denial] = await Promise.all([other(race), cancel(race, 409)])
        assert.equal((await tracking.json()).status, 'PREPARING')
        assert.equal(denial.data.error.code, 'TOO_LATE')
        assert.deepEqual((await history('race', race)).states, expected.slice(0, 3))
        ok('two pools cancel against preparation')
      } finally {
        restart.closeAllConnections()
        restart.close()
      }
      for (const last of ['2', 'invalid', '99']) {
        const response = await fetch(`${base + route(id)}/events`, {
          headers: { ...a.headers, 'Last-Event-ID': last },
        })
        assert.match(response.headers.get('content-type'), /text\/event-stream/)
        assert.deepEqual(
          Array.from((await response.text()).matchAll(/^id: (\d+)/gm), (m) => Number(m[1])),
          last === '2' ? [3, 4, 5] : [1, 2, 3, 4, 5],
        )
      }
      ok('terminal SSE sequence replay and invalid cursor recovery')
      const controller = new AbortController()
      const stream = await fetch(`${base + route(await purchase())}/events`, {
        headers: a.headers,
        signal: controller.signal,
      })
      const first = await stream.body.getReader().read()
      assert.match(Buffer.from(first.value).toString(), /PLACED/)
      assert.equal(db.idleCount, db.totalCount)
      controller.abort()
      ok('live stream holds no PostgreSQL lease while waiting, client abort')
    } else {
      await preview({}, 409)
      await call(a.headers, path, {}, 400)
      await call({ cookie: a.headers.cookie }, `${path}/preview`, {}, 403)
      await call({}, `${path}/preview`, {}, 401)
      const cart = await a.edit(add)
      await preview({ cart_version: cart.version + 1 }, 409)
      const normal = await preview({ cart_version: cart.version })
      assert.deepEqual(normal.cart, cart.applied_version === undefined ? cart : await a.get())
      assert.equal(normal.stage, 'FINAL')
      assert.equal(Date.parse(normal.expires_at) - ms, 300000)
      assert.equal(Buffer.from(normal.confirmation_id, 'base64url').length, 32)
      assert(!JSON.stringify(normal).includes('never expose'))
      assert.equal((await facts('A before', normal)).purchases, 0)
      await place({ confirmation_id: randomBytes(32).toString('base64url') }, {}, 409)
      await place(normal, {}, 409, undefined, b)
      await place(normal, { total: 1 }, 400)
      const key = randomUUID()
      await place(normal, { request_id: randomUUID() }, 400, key)
      const committed = (await place(normal, {}, 200, key)).data.order
      assert.deepEqual(await facts('A after', normal), {
        cart: 'CHECKED_OUT',
        stages: 'FINAL:USED',
        approvals: 1,
        purchases: 1,
        items: 1,
        history: 'PLACED',
        receipts: 'PLACED',
        linked: null,
      })
      ok(
        'preview, version, ownership, authentication, CSRF, forged totals, missing and invented secret, ordinary atomic purchase',
      )
      await place(normal, {}, 409)
      const retry = await place(normal, { approved: true, request_id: key })
      assert.equal(retry.data.order.order_id, committed.order_id)
      await place(normal, { approved: false }, 409, key)
      await place(normal, {}, 409, key, b)
      ok('used, conflicting and foreign replay rejected, lost response recovered via body key')

      const immutable = () =>
        one(
          'select total,address_snapshot,name,unit_price,quantity,line_total from orders o join order_items i on i.order_id=o.id where o.id=$1',
          [committed.order_id],
        )
      const original = await immutable()
      const dish = await one("select name,price from dishes where id='D0001'")
      await patch({ address: 'second private destination' })
      await q("update dishes set name='synthetic',price=1 where id='D0001'")
      assert.deepEqual(await immutable(), original)
      await q("update dishes set name=$1,price=$2 where id='D0001'", [dish.name, dish.price])
      await assert.rejects(
        q("update orders set address_snapshot='{}' where id=$1", [committed.order_id]),
        { code: '23514' },
      )
      await assert.rejects(
        q("update order_items set name='changed' where order_id=$1", [committed.order_id]),
        { code: '23514' },
      )
      ok(
        'immutable approved amounts, destination and item content after profile and catalogue edits',
      )
      await a.edit(add)
      const superseded = await preview(),
        rejected = await preview()
      await place(superseded, {}, 409)
      await place(rejected, { approved: false }, 409)
      await place(rejected, {}, 409)
      assert.equal(await state(rejected), 'VOID')
      const expired = await preview()
      ms += 300000
      await place(expired, {}, 409)
      assert.equal(await state(expired), 'EXPIRED')
      const changed = await preview()
      await a.edit(add)
      await place(changed, {}, 409)
      const moved = await preview()
      await patch({ address: 'new private destination' })
      await place(moved, {}, 409)
      ok('supersession, explicit refusal, void, exclusive expiry, edited cart and profile')
      const price = (value) => q("update dishes set price=$1 where id='D0001'", [value])
      const stale = await preview()
      await facts('D before', stale)
      await price(34301)
      assert.equal(await state(stale), 'VOID')
      assert.equal((await place(stale, {}, 409)).data.error.code, 'INVALID_CONFIRMATION')
      assert.equal(await state(stale), 'VOID')
      await preview({}, 422)
      await price(dish.price)
      await place(stale, {}, 409)
      assert.equal((await facts('D after', stale)).purchases, 0)
      const restored = await preview()
      await price(34301)
      await price(dish.price)
      await place(restored, {}, 409)
      const closed = await preview()
      await q("update restaurants set is_open=false where id='R001'")
      await place(closed, {}, 409)
      await preview({}, 409)
      await q("update restaurants set is_open=true where id='R001'")
      await place(closed, {}, 409)
      const unavailable = await preview()
      await q("update dishes set available=false where id='D0001'")
      assert.equal(await state(unavailable), 'VOID')
      await place(unavailable, {}, 409)
      await preview({}, 422)
      await q("update dishes set available=true where id='D0001'")
      await place(unavailable, {}, 409)
      ok('observed price mismatch, restoration before or after denial, closure and stock')
      const real = await preview()
      await assert.rejects(
        q("update confirmations set snapshot='{}' where digest=$1", [digest(real.confirmation_id)]),
        { code: '23514' },
      )
      for (const extra of [false, true]) {
        const source = await preview(),
          fake = { confirmation_id: randomBytes(32).toString('base64url') }
        await q("update confirmations set state='VOID' where digest=$1", [
          digest(source.confirmation_id),
        ])
        await q(
          `insert into confirmations(user_id,cart_id,cart_version,profile_revision,policy_revision,snapshot,digest,stage,state,expires_at,prior_id,created_at,updated_at)
 select user_id,cart_id,cart_version,profile_revision,policy_revision,case when $3 then snapshot||jsonb_build_object('stage','EXTRA','prior',id) else snapshot||'{"altered":true}'::jsonb end,$2,case when $3 then 'EXTRA' else 'FINAL' end,'LIVE',expires_at,case when $3 then id end,created_at,updated_at from confirmations where digest=$1`,
          [digest(source.confirmation_id), digest(fake.confirmation_id), extra],
        )
        await place(fake, { approved: true }, 409)
        assert.equal(await state(fake), 'VOID')
      }
      ok('database guard plus tampered snapshot and fabricated EXTRA parent rejected')
      await end()
      await a.edit({ dish_id: 'D0003' })
      const risky = await preview()
      await a.edit(
        {
          action: 'swap',
          dish_id: 'D9999',
          replace_dish_id: 'D0003',
          cart_version: risky.cart.version,
          limits: { allergens: ['tree nuts'] },
        },
        422,
      )
      const blocked = await a.get()
      assert(!blocked.policy_blocked && blocked.blockers.includes('ALLERGEN'))
      await preview({}, 422)
      await place(risky, {}, 409)
      await a.edit({ action: 'restrict', limits: { allergens: ['unresolved nut'] } })
      assert((await a.get()).policy_blocked)
      await preview({}, 422)
      await end()
      ok(
        'failed swap commits new exclusion, concrete blocker despite false flag, unresolved policy',
      )
      for (const value of [199999, 200000, 200001]) {
        await price(value)
        await a.edit(add)
        const t = await preview()
        assert.equal(Math.round(t.cart.total * 100), value)
        assert.equal(t.requires_extra, value > 200000)
        assert.equal((await facts(`B before ${value}`, t)).purchases, 0)
        ms += 1000
        const firstKey = randomUUID()
        const first = (await place(t, { approved: true }, 200, firstKey)).data
        if (value <= 200000) {
          assert.equal(first.result, 'PLACED')
        } else {
          assert.equal(first.result, 'EXTRA_REQUIRED')
          const challenge = first.quote
          assert.equal(challenge.stage, 'EXTRA')
          assert(challenge.confirmation_id !== t.confirmation_id)
          assert.equal(challenge.expires_at, t.expires_at)
          assert.deepEqual(challenge.cart, t.cart)
          const midway = await facts('B first', t)
          assert(midway.linked && midway.approvals === 1 && midway.purchases === 0)
          assert.equal((await place(t, {}, 409, firstKey)).data.error.code, 'REPREVIEW_REQUIRED')
          await place(t, { approved: true }, 409)
          await place(challenge, { approved: true }, 409, undefined, b)
          assert.equal(
            (await place(challenge, { approved: true }, 200, randomUUID())).data.result,
            'PLACED',
          )
          await place(challenge, { approved: true }, 409)
        }
        const after = await facts(`B after ${value}`, t)
        assert.equal(after.approvals, value > 200000 ? 2 : 1)
        assert.equal(after.purchases, 1)
        ok(`synthetic threshold paise ${value}`)
      }
      await price(dish.price)
      await a.edit({ ...add, quantity: 6 })
      const extra = async () => {
        const first = await preview()
        assert.equal(first.cart.total, 2058)
        return (await place(first)).data.quote
      }
      await place(await extra(), {}, 409)
      const late = await extra()
      ms += 300000
      await place(late, { approved: true }, 409)
      assert.equal(await state(late), 'EXPIRED')
      const excess = await extra()
      await q('update profiles set budget=200000 where user_id=$1', [a.id])
      await place(excess, { approved: true }, 422)
      assert.equal((await facts('', excess)).purchases, 0)
      await patch({ budget: 100000 })
      const valid = await extra()
      assert.equal((await place(valid, { approved: true })).data.order.total, 2058)
      ok(
        'real D0001 x6, explicit EXTRA required, shared expiry, budget beats second approval and fresh success',
      )
      for (const same of [true, false]) {
        await a.edit(add)
        const t = await preview(),
          k = randomUUID()
        assert.equal((await facts('C before', t)).purchases, 0)
        const attempts = await Promise.all([
          place(t, {}, null, k),
          place(t, {}, null, same ? k : randomUUID()),
        ])
        const statuses = attempts.map((x) => x.r.status).sort()
        console.log('C responses', statuses)
        assert.deepEqual(statuses, same ? [200, 200] : [200, 409])
        if (same) assert.equal(attempts[0].data.order.order_id, attempts[1].data.order.order_id)
        const result = await facts('C after', t)
        assert(
          result.approvals === 1 &&
            result.purchases === 1 &&
            result.items === 1 &&
            result.receipts === 'PLACED' &&
            result.history === 'PLACED',
        )
        ok(same ? 'concurrent same-key recovery' : 'distinct keys race one consumption')
      }
      for (const profile of [false, true]) {
        await a.edit(add)
        const t = await preview()
        const revision = (await a.get('/api/profile')).revision
        const [attempt, edit] = await Promise.all([
          place(t, {}, null),
          profile
            ? call(a.headers, '/api/profile', { revision, budget: 100 })
            : call(a.headers, `${root}/items`, { ...add, cart_version: t.cart.version }, null),
        ])
        assert([200, 409].includes(attempt.r.status))
        const result = await facts('serialized', t)
        assert.equal(result.purchases, Number(attempt.r.status === 200))
        assert.equal(edit.r.status, !profile && result.purchases ? 409 : 200)
        if (result.purchases) assert.equal(attempt.data.order.total, 343)
        else assert.equal(await state(t), 'VOID')
        if (profile) await patch({ budget: 100000 })
        await end()
        ok(profile ? 'placement vs profile cap' : 'placement vs versioned edit')
      }
      await q(
        "CREATE FUNCTION simulate_failure() RETURNS trigger LANGUAGE plpgsql AS $fault$ BEGIN RAISE EXCEPTION 'test'; END $fault$",
      )
      await a.edit(add)
      const fault = await preview(),
        faultKey = randomUUID()
      const pristine = await facts('', fault)
      for (const table of ['approval_events', 'order_items', 'order_status_history', 'requests']) {
        await q(
          'CREATE TRIGGER inject BEFORE INSERT ON ' +
            table +
            ' FOR EACH ROW EXECUTE FUNCTION simulate_failure()',
        )
        await place(fault, {}, 503, faultKey)
        await q(`DROP TRIGGER inject ON ${table}`)
        assert.deepEqual(await facts(`rollback ${table}`, fault), pristine)
        ok(`full rollback at ${table}`)
      }
      await place(fault, {}, 200, faultKey)
      assert.equal((await facts('', fault)).purchases, 1)
      ok('retry after rollback creates exactly one purchase')
      const host = (await call(a.headers, '/api/mcp-token', {})).data
      const external = (c) => resolveGrant(c, host.token, 'MCP')
      await editCart(db, external, add, clock)
      const hostQuote = await previewOrder(db, external, {}, clock)
      assert.equal(
        (await placeOrder(db, external, { confirmation_id: hostQuote.confirmation_id }, clock))
          .result,
        'PLACED',
      )
      ok('HOST service attestation without undocumented field')
      const genie = async (owner) => {
        const grant = await internalGrant(db, owner.raw)
        return (c) => resolveGrant(c, grant.token, 'MCP')
      }
      const auth = await genie(a),
        foreign = await genie(b)
      await a.edit(add)
      const scope = { conversation: randomUUID(), turn: 1 }
      await q(
        "insert into conversations(id,user_id,state,turn,redacted_context) values($1,$2,'PENDING',1,'{}')",
        [scope.conversation, a.id],
      )
      const env = { QUOTE_KEY_VERSION: 'v1', QUOTE_KEY: randomBytes(32).toString('base64') }
      const seen = new Set()
      for (const mode of ['valid', 'tampered', 'missing', 'rotated', 'expired']) {
        const t = await previewOrder(db, auth, {}, clock)
        const secret = t.confirmation_id
        const display = await sealQuote(db, auth, scope, secret, env, clock)
        const saved = await one(
          'select ciphertext,nonce from quote_envelopes where display_id=$1',
          [display],
        )
        assert(!saved.ciphertext.includes(secret))
        seen.add(saved.nonce.toString('hex'))
        const recover = (principal = auth, context = scope, settings = env, ref = display) =>
          recoverQuote(second, principal, context, ref, settings, clock)
        const error = { message: 'REPREVIEW_REQUIRED' }
        if (mode === 'valid') {
          await assert.rejects(recover(foreign), error)
          await assert.rejects(recover(auth, { ...scope, conversation: randomUUID() }), error)
          await assert.rejects(recover(auth, { ...scope, turn: 2 }), error)
          await assert.rejects(recover(auth, scope, env, randomUUID()), error)
          assert((await recover()) === secret)
          await assert.rejects(
            placeOrder(db, auth, { confirmation_id: secret, approved: true }, clock),
            { message: 'APPROVAL_REQUIRED' },
          )
          await placeOrder(
            db,
            auth,
            { confirmation_id: secret, approved: true },
            clock,
            randomUUID(),
          )
          await a.edit(add)
        } else {
          if (mode === 'tampered')
            await q(
              'update quote_envelopes set ciphertext=set_byte(ciphertext,0,get_byte(ciphertext,0)#1) where display_id=$1',
              [display],
            )
          if (mode === 'expired') ms += 300000
          await assert.rejects(
            recover(
              auth,
              scope,
              mode === 'missing'
                ? {}
                : mode === 'rotated'
                  ? { ...env, QUOTE_KEY_VERSION: 'v2' }
                  : env,
            ),
            error,
          )
          await assert.rejects(recover(), error)
        }
        assert(!(await one('select 1 from quote_envelopes where display_id=$1', [display])))
        assert(!JSON.stringify(logs).includes(secret))
        ok(`independent Genie recovery ${mode}`)
      }
      assert.equal(seen.size, 5)
      const evaluator = (
        await call({}, '/api/eval/token', {
          diet: 'veg',
          budget: 2000,
          allergens: [],
          city: 'Bengaluru',
        })
      ).data
      const evalAuth = (c) => resolveGrant(c, evaluator.token, 'MCP')
      await editCart(db, evalAuth, add, clock)
      const estimated = await previewOrder(db, evalAuth, {}, clock)
      assert.match(estimated.delivery_summary, /centroid/)
      assert.equal(
        (await placeOrder(db, evalAuth, { confirmation_id: estimated.confirmation_id }, clock))
          .result,
        'PLACED',
      )
      ok('exact evaluator grant, centroid quote, ordinary host semantics')
      await q("update profiles set location_source='UNSERVED',lat=null,lng=null where user_id=$1", [
        a.id,
      ])
      assert((await a.get()).blockers.includes('NO_LOCATION'))
      await preview({}, 422)
      ok('missing location prevents preview')
      await b.edit(add)
      const web = (c) => resolveGrant(c, b.raw, 'WEB')
      await q(
        "update restaurants set opens=(timezone('Asia/Kolkata',clock_timestamp())-interval '1 hour')::time,closes=(timezone('Asia/Kolkata',clock_timestamp())+interval '1 hour')::time where id='R001'",
      )
      const dbQuote = await previewOrder(db, web, {})
      const actual = await one(
        'select extract(epoch from expires_at-created_at)::int ttl,expires_at>clock_timestamp() live from confirmations where digest=$1',
        [digest(dbQuote.confirmation_id)],
      )
      assert.deepEqual(actual, { ttl: 300, live: true })
      assert.equal(
        (await placeOrder(db, web, { confirmation_id: dbQuote.confirmation_id })).result,
        'PLACED',
      )
      ok(
        'real database clock, synthetic open window, 300 second TTL and live conditional consumption',
      )
      assert(!JSON.stringify(logs).includes(normal.confirmation_id))
    }
    console.log(action, passed, 'groups passed')
  } finally {
    server.closeAllConnections()
    server.close()
    await second.end()
  }
}
