import { test } from 'node:test'
import assert from 'node:assert/strict'
import { consume, current } from '../../apps/web/src/stream.mjs'
import { randomUUID } from 'node:crypto'
const id = randomUUID(),
  start = { turn_id: id, conversation_id: randomUUID(), revision: 1, type: 'turn_started' },
  done = { turn_id: id, type: 'done' }
const run = (events, out = []) =>
  consume(
    new Response(
      new ReadableStream({
        start(c) {
          for (const b of new TextEncoder().encode(
            events.map((e) => JSON.stringify(e) + '\n').join(''),
          ))
            c.enqueue(Uint8Array.of(b))
          c.close()
        },
      }),
      { headers: { 'content-type': 'application/x-ndjson' } },
    ),
    id,
    (e) => out.push(e),
  )
test('UTF8 fragmentation and trace boundaries', async () => {
  const a = []
  await run([start, { turn_id: id, type: 'text_delta', text: '₹250' }, done], a)
  assert.equal(a[1].text, '₹250')
})
test('interruption, duplicate end, foreign turn and secret fields', async () => {
  for (const events of [
    [start],
    [start, done, done],
    [start, { ...done, turn_id: randomUUID() }],
    [start, { ...done, confirmation_id: 'test' }],
  ])
    await assert.rejects(run(events))
})
test('expired, stale or blocked quote', () => {
  const cart = { cart_id: id, version: 1, policy_revision: 1, blockers: [] },
    q = { cart, expires_at: new Date(1000).toISOString() }
  assert(current(q, cart, 999))
  assert(!current(q, cart, 1000))
  for (const p of [
    { version: 2 },
    { policy_revision: 2 },
    { policy_blocked: true },
    { blockers: ['budget'] },
  ])
    assert(!current(q, { ...cart, ...p }, 1))
})
