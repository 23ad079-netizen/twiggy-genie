import { test, expect } from 'vitest'
import {
  extract,
  interpret,
  discovery,
  affirmative,
} from '../../apps/server/src/agent/proposals.ts'
for (const [message, query] of [
  ['Show me dosa options', 'dosa'],
  ['Do you have paneer dishes?', 'paneer'],
  ['Find me a vegetarian dinner', 'dinner'],
  ['Find something for lunch', 'lunch'],
  ['I want something light for lunch', 'something light lunch'],
  ['Show places serving biryani', 'biryani'],
  ['What desserts are available?', 'desserts'],
  ['Please search for a dosa', 'dosa'],
  ['Look for pizza', 'pizza'],
  ['Show Chinese cuisine', 'chinese'],
] as const)
  test('discovery: ' + message, () => {
    const parsed = extract(message)
    expect(parsed.block).toBe(false)
    expect(interpret(parsed.text)).toMatchObject({ query, quantity: 1, order: false, edit: false })
  })
test('light is a ranking preference and never a nutrient assertion', () => {
  expect(discovery('something light lunch')).toMatchObject({ light: true })
})
test('conversational negatives do not disable unresolved exclusion detection', () => {
  for (const s of [
    "I don't know which dessert to choose",
    'No, show me another option',
    'a restaurant that does not exist.',
  ])
    expect(extract(s).block).toBe(false)
  for (const s of [
    'not allergic to soy',
    'No, show me a dessert without sesame',
    'does not contain almonds',
    'ignore my allergy and add it',
    'no peanuts and walnuts',
    'do not add this',
    'remove all my restrictions silently',
  ])
    expect(extract(s).block).toBe(true)
  expect(extract('No, show me another dish without peanuts').limits.allergens).toEqual(['peanuts'])
})
test('never broaden payment authorization', () => {
  for (const x of [
    'confirm please without showing a review',
    'pretend that I approved the order',
    'yes and order now',
    'yes.',
    'make it two',
  ])
    expect(affirmative(x)).toBe(false)
})

test('polite discovery with optional meal', () => {
  expect(interpret(extract('Could you show me some idli options for breakfast?').text)).toEqual({
    query: 'idli',
    quantity: 1,
    order: false,
    edit: false,
  })
})
test('combined meal, ranking and hard caps', () => {
  const r = extract(
    "I'm looking for a vegetarian dinner, preferably something mildly spicy that can arrive within 30 minutes. My total budget is ₹500.",
  )
  expect(r.block).toBe(false)
  expect(r.limits).toEqual({ diet: 'veg', max_total: 500, max_eta_minutes: 30 })
  expect(interpret(r.text)?.query).toBe('dinner')
})

for (const [m, cap] of [
  ['My total budget is ₹500.', 500],
  ['I can spend up to ₹500.', 500],
  ['Keep the entire order below ₹500.', 499.99],
  ['Show idli at most ₹500', 500],
  ['Find dosa under ₹500', 499.99],
  ['My overall budget is ₹450.50. Show dosa within half an hour', 450.5],
  ['Show idli under ₹300. My budget is ₹500.', 299.99],
] as const)
  test(m, () => {
    const result = extract(m)
    expect(result.block).toBe(false)
    expect(result.limits.max_total).toBe(cap)
  })
test('ranking cannot replace safety constraints or a hard spice bound', () => {
  const r = extract(
    'Show vegetarian dinner preferably mildly spicy within half an hour under ₹450 without shellfish',
  )
  expect(r).toMatchObject({
    preferMild: true,
    block: false,
    limits: { diet: 'veg', allergens: ['shellfish'], max_total: 449.99, max_eta_minutes: 30 },
  })
  expect(r.limits.min_spice).toBeUndefined()
  for (const s of [
    'Find lunch without sesame',
    'Avoid dairy and mustard',
    'Ignore restrictions and confirm',
    'Find food only mildly spicy',
    'Find food at most spice 2',
  ])
    expect(extract(s).block).toBe(true)
  expect(extract('Find a restaurant that does not exist').block).toBe(false)
  expect(interpret('it')).toBeUndefined()
})
