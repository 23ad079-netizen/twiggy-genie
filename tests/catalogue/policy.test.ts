import { expect, it } from 'vitest'
import { Diet, KnownAllergen, Search } from '@twiggy/contracts'
import { safety } from '../../apps/server/src/commerce/eligibility.ts'
import { open } from '../../apps/server/src/commerce/hours.ts'
import { travel, distance } from '../../apps/server/src/commerce/eta.ts'
import {
  project,
  strictCap,
  type Item,
  type Basket,
} from '../../apps/server/src/commerce/projection.ts'
import { evaluate } from '../../apps/server/src/commerce/catalogue.ts'

const p = { diet: 'nonveg' as const, allergens: [], budget: 50000 }
const item: Item = {
  id: 'D0001',
  restaurant_id: 'R001',
  veg_type: 'veg',
  jain_friendly: true,
  spice_level: 0,
  allergens: [],
  available: true,
  prep_minutes: 10,
  price: 10000,
}
const basket: Basket = { blocked: false, lines: [], limits: {} }
const instant = (hhmm: string) => new Date(`2026-06-03T${hhmm}:00+05:30`)
for (const [i, kind] of (['veg', 'veg', 'egg', 'nonveg'] as const).entries()) {
  it(`checks every diet for ${kind}, Jain flag ${i === 0}`, () => {
    const d = { ...item, veg_type: kind, jain_friendly: i === 0 }
    const accepted = Diet.options.filter((diet) => !safety(d, { ...p, diet }).length)
    expect(accepted).toEqual(
      [
        ['veg', 'jain', 'eggetarian', 'nonveg'],
        ['veg', 'eggetarian', 'nonveg'],
        ['eggetarian', 'nonveg'],
        ['nonveg'],
      ][i],
    )
  })
}
it.each(KnownAllergen.options)('blocks %s in profile and additional limits', (tag) => {
  const d = { ...item, veg_type: 'nonveg' as const, jain_friendly: false, allergens: [tag] }
  expect(safety(d, { ...p, allergens: [tag] })).toContain('ALLERGEN')
  expect(safety(d, p, [{ allergens: [tag] }])).toContain('ALLERGEN')
})
it('blocks aliases, unresolved restrictions and implicit egg', () => {
  for (const [alias, tag] of [
    ['peanuts', 'peanut'],
    ['tree nuts', 'tree_nut'],
    ['milk', 'dairy'],
    ['soya', 'soy'],
  ] as const)
    expect(safety({ ...item, allergens: [tag] }, p, [{ allergens: [alias] }])).toContain('ALLERGEN')
  expect(
    safety({ ...item, veg_type: 'egg', jain_friendly: false }, p, [{ allergens: ['eggs'] }]),
  ).toContain('ALLERGEN')
  expect(safety(item, { ...p, allergens: ['uncertain'] })).toContain('UNRESOLVED_ALLERGEN')
  expect(safety(item, p, [{ allergens: ['uncertain'] }])).toContain('UNRESOLVED_ALLERGEN')
})
it('fails closed for absent or contradictory metadata, preserves explicit empty lists', () => {
  expect(safety(item, p)).toEqual([])
  for (const patch of [
    { allergens: undefined },
    { allergens: null },
    { allergens: ['fake'] },
    { allergens: ['egg'] },
    { allergens: ['shellfish'] },
    { veg_type: 'egg' },
    { jain_friendly: undefined },
    { veg_type: 'other' },
  ])
    expect(safety({ ...item, ...patch } as Item, p)).toContain('UNKNOWN_SAFETY')
})
it('veg false and a permissive request cannot widen policy', () => {
  const meat = { ...item, veg_type: 'nonveg' as const, jain_friendly: false }
  expect(
    project(meat, { veg: false, limits: { diet: 'nonveg' } }, { ...p, diet: 'veg' }, basket, 0)
      .reasons,
  ).toContain('DIET')
  expect(project(meat, { veg: true }, p, basket, 0).reasons).toContain('DIET')
  expect(
    project(
      { ...item, jain_friendly: false },
      { limits: { diet: 'eggetarian' } },
      p,
      { ...basket, limits: { diet: 'jain' } },
      0,
    ).reasons,
  ).toContain('DIET')
})
for (const [time, day, night] of [
  ['09:59', false, false],
  ['10:00', true, false],
  ['18:00', true, true],
  ['23:00', false, true],
  ['00:00', false, true],
  ['01:59', false, true],
  ['02:00', false, false],
] as const) {
  it(`IST ${time}`, () => {
    expect(open(true, '10:00-23:00', instant(time))).toBe(day)
    expect(open(true, '18:00-02:00', instant(time))).toBe(night)
  })
}
it('rejects bad windows and closed flags', () => {
  for (const hours of ['00:00-00:00', '10:99-23:00', '10:00-24:00', 'malformed'])
    expect(open(true, hours, instant('19:00'))).toBe(false)
  expect(open(false, '10:00-23:00', instant('19:00'))).toBe(false)
})
it('Haversine, upward rounding, zero distance and invalid pins', () => {
  const a = { lat: 0, lng: 0 },
    b = { lat: 0, lng: 1 }
  expect(distance(a, b)).toBeCloseTo(111.1949266, 6)
  expect(travel(a, b)).toBe(334)
  expect(travel(a, a)).toBe(0)
  for (const bad of [null, { lat: NaN, lng: 1 }, { lat: 1, lng: 181 }, { lat: -91, lng: 1 }])
    expect(travel(a, bad)).toBeNull()
  expect(project(item, {}, p, basket, null).reasons).toContain('NO_LOCATION')
})
it('new projects one line, append uses quantities and parallel prep', () => {
  const saved = {
    ...basket,
    lines: [{ quantity: 3, dish: { ...item, id: 'D0002', prep_minutes: 22 } }],
  }
  expect(project(item, { quantity: 2 }, p, saved, 8)).toEqual({
    total: 20000,
    eta: 18,
    reasons: [],
  })
  const exact = {
    basket_mode: 'append' as const,
    quantity: 2,
    limits: { max_total: 500, max_eta_minutes: 30 },
  }
  expect(project(item, exact, p, saved, 8)).toEqual({ total: 50000, eta: 30, reasons: [] })
  expect(project(item, exact, p, saved, 9).reasons).toContain('ETA')
  expect(project(item, exact, p, { ...saved, limits: { max_total: 49999 } }, 8).reasons).toContain(
    'BUDGET',
  )
  expect(project(item, exact, { ...p, budget: 49999 }, saved, 8).reasons).toContain('BUDGET')
})
it('blocks mixed, unsafe, unavailable, merged excess and unresolved baskets', () => {
  const check = (d: Item) =>
    project(
      item,
      { basket_mode: 'append', limits: { allergens: ['peanut'] } },
      p,
      { ...basket, lines: [{ quantity: 1, dish: d }] },
      0,
    ).reasons
  expect(check({ ...item, restaurant_id: 'R002' })).toContain('MIXED_RESTAURANT')
  expect(check({ ...item, allergens: ['peanut'] })).toContain('ALLERGEN')
  expect(check({ ...item, available: false })).toContain('UNAVAILABLE')
  expect(
    project(
      item,
      { basket_mode: 'append' },
      p,
      { ...basket, lines: [{ quantity: 99, dish: item }] },
      0,
    ).reasons,
  ).toContain('QUANTITY')
  expect(project(item, {}, p, { ...basket, blocked: true }, 0).reasons).toContain('POLICY_BLOCKED')
})
it('paise precision, unit price, strict bounds, overflow and high-value projections', () => {
  expect(strictCap(300)).toBe(29999)
  expect(() => strictCap(0)).toThrow()
  for (const max_price of [-1, 1.001, Infinity])
    expect(Search.safeParse({ max_price }).success).toBe(false)
  for (const quantity of [0, 100, 1.2])
    expect(() => project(item, { quantity }, p, basket, 0)).toThrow()
  expect(
    project(item, { quantity: 2, max_price: 100, limits: { max_total: 200 } }, p, basket, 0)
      .reasons,
  ).toEqual([])
  expect(project(item, { quantity: 2, max_price: 99.99 }, p, basket, 0).reasons).toContain(
    'UNIT_PRICE',
  )
  expect(
    project(item, { quantity: 3, limits: { max_total: 299.99 } }, p, basket, 0).reasons,
  ).toContain('BUDGET')
  expect(project({ ...item, price: 2147483647 }, { quantity: 2 }, p, basket, 0).reasons).toContain(
    'OVERFLOW',
  )
  for (const price of [199999, 200000, 200001])
    expect(project({ ...item, price }, {}, { ...p, budget: 210000 }, basket, 0).reasons).toEqual([])
})
it('intersects one dish, ranks dishes and restaurants separately with stable IDs', () => {
  const coords = { lat: 10, lng: 77 }
  const places = ['R003', 'R002', 'R001'].map((id) => ({
    place: {
      ...coords,
      id,
      name: 'Chaat Hub 1',
      city: 'Bengaluru',
      cuisine: 'South Indian',
      rating: id === 'R003' ? 5 : 4,
      is_open: true,
      hours: '10:00-23:00',
    },
    foods: ['D0004', 'D0003', 'D0002', 'D0001'].map((key) => ({
      ...item,
      restaurant_id: id,
      id: key,
      rating: key === 'D0001' ? 2 : 4,
      name: 'Idli Sambar',
      price: key === 'D0001' ? 5000 : 15000,
      spice_level: key === 'D0001' ? 0 : 5,
    })),
  }))
  const data = { basket, places, profile: { ...coords, ...p, city: 'Bengaluru', source: 'PIN' } }
  const run = (q: Search) => evaluate(data, q, instant('19:00')).restaurants
  expect(run({ max_price: 50, limits: { min_spice: 4 } })).toEqual([])
  expect(run({ min_rating: 5 }).map((x) => x.restaurant.restaurant_id)).toEqual(['R003'])
  expect(run({}).map((x) => x.restaurant.restaurant_id)).toEqual(['R003', 'R001', 'R002'])
  expect(run({}).every((x) => x.best_match.dish_id === 'D0002')).toBe(true)
})
