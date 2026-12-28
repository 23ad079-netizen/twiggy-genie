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
