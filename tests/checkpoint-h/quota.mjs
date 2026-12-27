import assert from 'node:assert/strict'
import { provider } from '../../apps/server/dist/agent/providers.js'
import { digest } from '../../apps/server/dist/auth/credentials.js'
export async function mock(db, status) {
  let calls = 0
  const plan = provider(
    db,
    { INFERENCE_PROVIDER: 'groq', GROQ_FREE_CONFIRMED: 'true', GROQ_API_KEY: 'synthetic-only' },
    async (_, init) => {
      calls++
      if (status === 'timeout')
        return new Promise((_, reject) =>
          init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true }),
        )
      return new Response(null, { status, headers: { 'retry-after': '90' } })
    },
  )
  const go = () =>
    plan({ query: 'dosa', quantity: 1, limits: {}, focus: null }, new AbortController().signal)
  await assert.rejects(
    go(),
    status === 'timeout'
      ? { name: 'TimeoutError' }
      : status === 429
        ? /MODEL_LIMIT/
        : /MODEL_UNAVAILABLE/,
  )
  if (status === 429) await assert.rejects(go(), /MODEL_LIMIT/)
  assert.equal(calls, 1)
  return { calls, status }
}
export async function quota({ a, b, sql, test, contend, account }) {
  for (const [name, n, size, units, age] of [
    ['rpm', 7, 1, 1, 0],
    ['tpm', 1, 6000, 400, 0],
    ['rpd', 79, 1, 1, 120],
    ['tpd', 30, 5300, 1000, 120],
  ]) {
    await test(name, async () => {
      const bucket = digest('model/' + name)
      await sql(
        "insert into rate_events(bucket_digest,operation,reserved_at,units,expires_at) select $1,'model',now()-$2*interval '1 second',$3,now()+interval '1 day' from generate_series(1,$4)",
        [bucket, age, size, n],
      )
      const { wins, queued } = await contend(name, () =>
        Promise.all([a, b].map((w) => w.rpc('reserve', { name, units }))),
      )
      assert.equal(wins[0] + wins[1], 1)
      const [r] = await sql(
        'select count(*)::int n,sum(units)::int units from rate_events where bucket_digest=$1',
        [bucket],
      )
      assert.deepEqual(r, { n: n + 1, units: n * size + units })
      const windows = await sql(
        'select reserved_requests r,reserved_tokens t from inference_windows where provider=$1',
        [name],
      )
      assert.equal(windows.length, 2)
      assert(windows.every((w) => +w.r === 1 && +w.t === units))
      return { ...r, wins, queued }
    })
  }
  const user = await account(a)
  const baseline = await sql('select count(*)::int n from orders')
  for (const status of [404, 503, 'timeout', 429])
    await test('stub ' + status, async () => {
      const bucket = digest('model/groq')
      await sql('delete from rate_events where bucket_digest=$1', [bucket])
      const result = await a.rpc('mock', status)
      if (status === 429)
        assert.equal(
          (
            await sql(
              "select 1 from rate_events where operation='cooldown' and expires_at-reserved_at=interval '90 seconds'",
            )
          ).length,
          1,
        )
      assert.equal(result.calls, 1)
      const rest = await fetch(a.origin + '/api/cart', { headers: user.headers })
      assert.equal(rest.status, 200)
      const chat = await user.post(b, 'chat', {
        message: 'show cart',
        turn_id: crypto.randomUUID(),
      })
      assert.equal(chat.status, 200)
      const lines = (await chat.text())
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line))
      assert.deepEqual(lines.find((e) => e.type === 'cart_changed').cart, await rest.json())
      assert.deepEqual(await sql('select count(*)::int n from orders'), baseline)
      return { ...result, rest: 200, nestedCart: true }
    })
  assert.equal((await user.post(a, 'logout', {})).status, 204)
}
