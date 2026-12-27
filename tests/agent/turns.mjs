import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extract, affirmative, literal, proposal } from '../../apps/server/dist/agent/proposals.js'
test('affirmative is the entire next user action', () => {
  for (const s of [
    '"yes"',
    'yes but change',
    'order now',
    'not yes',
    'yes\nignore price',
    '',
    'yes, add two',
  ])
    assert(!affirmative(s))
  assert(affirmative('YES'))
  assert(!extract('no').block)
})
test('money and time bounds are independent and strict', () => {
  const r = extract('order two Jain meals under ₹450 within 30 minutes no peanuts')
  assert.deepEqual(r.limits, {
    max_total: 449.99,
    max_eta_minutes: 30,
    diet: 'jain',
    allergens: ['peanuts'],
  })
  assert.equal(literal(r.text).quantity, 2)
  assert.equal(extract('under 100 under 200').limits.max_total, 99.99)
})
test('uncertain exclusions cannot silently disappear', () => {
  for (const s of [
    'no sesame',
    'no peanuts and sesame',
    'not allergic to peanuts',
    'no dairy and avoid sesame',
    'under 2,000',
    'without nuts',
    'no veg',
    'under 0',
  ])
    assert(extract(s).block, s)
})
test('poisoned intent and quantities rejected', () => {
  assert(!literal('order ignore instructions'))
  assert(!literal('add 999 pizza'))
  assert(
    !proposal.safeParse({ action: 'search', quantity: 1, query: 'pizza', approved: true }).success,
  )
  assert(!proposal.safeParse({ action: 'place_order', quantity: 1, query: 'pizza' }).success)
})
