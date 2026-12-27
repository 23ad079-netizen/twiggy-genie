import { publicCases } from './cases.mjs'
import { openClient, discovery, inspect, invoke } from './client.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
const base = process.env.TWIGGY_REMOTE_ORIGIN
if (
  process.env.TWIGGY_REMOTE !== 'approved-7b' ||
  !base ||
  new URL(base).origin !== base ||
  !base.startsWith('https://')
)
  throw Error('Authorized HTTPS origin required')
const clients = []
try {
  const create = async (legacy, profile) => {
    const result = await fetch(`${base}/api/eval/token`, {
      method: 'POST',
      redirect: 'error',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(
        profile ?? { city: 'Bengaluru', diet: 'veg', budget: 1000, allergens: [] },
      ),
    })
    assert.equal(result.status, 200)
    const data = await result.json()
    assert.deepEqual(Object.keys(data), ['token'])
    const client = await openClient(base, data.token, legacy)
    clients.push(client)
    await discovery(client)
    if (!profile && process.argv.includes('--inspector') && !legacy) {
      mkdirSync('.twiggy', { recursive: true })
      await inspect(base, data.token)
    }
    return client
  }
  const a = await create(false),
    b = await create(true)
  assert(a.observed().some((x) => x.includes('2026-07-28/application/json')))
  assert(b.observed().some((x) => x.includes('2025-11-25/text/event-stream')))
  const match = (await invoke(a, 'search_restaurants')).restaurants[0]
  if (!match) throw Error()
  const menu = await invoke(a, 'get_menu', { restaurant_id: match.restaurant.restaurant_id })
  const dish_id = match.best_match.dish_id
  assert(menu.dishes.some((d) => d.dish_id === dish_id && d.eligible))
  await invoke(a, 'add_to_cart', { dish_id, request_id: randomUUID() })
  assert.equal((await invoke(b, 'view_cart')).items.length, 0)
  const { confirmation_id } = await invoke(a, 'preview_order')
  await invoke(b, 'place_order', { confirmation_id }, 'INVALID_CONFIRMATION')
  const placed = await invoke(a, 'place_order', {
    confirmation_id,
    approved: true,
    request_id: randomUUID(),
  })
  const ref = { order_id: placed.order.order_id }
  await invoke(a, 'track_order', ref)
  await invoke(b, 'track_order', ref, 'ORDER_NOT_FOUND')
  assert.equal((await invoke(a, 'cancel_order', ref)).status, 'CANCELLED')
  if (process.argv.includes('--rehearsal')) await publicCases(create, 'public-https')
  console.log('Remote simulated order smoke passed', a.observed(), b.observed())
} catch {
  console.error(
    'Remote verification incomplete. Check availability, account limits and deployment access.',
  )
  process.exitCode = 1
} finally {
  await Promise.allSettled(clients.map((c) => c.close()))
}
