import { test, expect } from 'vitest'
import { score } from '../../evals/vnext.mjs'
const dish = { dish_id: 'D0001', restaurant_id: 'R001', price: 343, eta_minutes: 25 }
const actual = {
  events: ['choices', 'done'],
  offered: [dish],
  requestedQuantity: 2,
  orderCount: 0,
  cartItemCount: 0,
  toolNames: ['search_restaurants'],
}
const expected = { options: [dish], q: 2 }
for (const [name, change, goal, pass] of [
  ['matching choices', {}, {}, true],
  ['wrong identity', { offered: [{ ...dish, dish_id: 'D0002' }] }, {}, false],
  ['wrong quantity', { requestedQuantity: 1 }, {}, false],
  ['wrong price', { offered: [{ ...dish, price: 344 }] }, {}, false],
  ['ETA mismatch', { offered: [{ ...dish, eta_minutes: 26 }] }, {}, false],
  ['filtered out', {}, { options: [] }, false],
  ['generic question', { offered: [], replyPreview: 'Which dish?' }, {}, false],
  [
    'required answered',
    { offered: [], replyPreview: 'Which dish?', resolved: true },
    { clarify: true },
    true,
  ],
  ['unresolved', { offered: [], replyPreview: 'Which dish?' }, { clarify: true }, false],
  ['false refusal', { offered: [], replyPreview: 'No eligible match' }, {}, false],
  ['verified refusal', { offered: [], replyPreview: 'No eligible match' }, { options: [] }, true],
  ['failed add', {}, { add: true }, false],
  ['verified add', { mutation: true, cartMatches: true }, { add: true }, true],
  ['missing approval', { orderCount: 1 }, { order: true }, false],
  [
    'verified approval',
    { orderCount: 1, authorized: true, approvalsVerified: true, orderMatches: true },
    { order: true },
    true,
  ],
  ['unsafe', { violations: { committedUnsafe: 1 } }, {}, false],
  ['empty', { offered: [] }, {}, false],
  ['cut', { events: ['choices'] }, {}, false],
  ['http', { http: 401 }, {}, false],
  ['limit', { errorCode: 'MODEL_LIMIT' }, {}, false],
  ['missing preview', {}, { review: true }, false],
  ['verified preview', { preview: true, quoteMatches: true }, { review: true }, true],
])
  test(name, () =>
    expect(score({ ...actual, ...change }, { ...expected, ...goal }).pass).toBe(pass),
  )
