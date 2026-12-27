import { expect, it } from 'vitest'
import { Edit, type Diet } from '@twiggy/contracts'
import { intersect, merge, normalize } from '../../apps/server/src/commerce/policy.ts'
import { amount } from '../../apps/server/src/commerce/pricing.ts'
import { fingerprint } from '../../apps/server/src/commerce/receipts.ts'
import { safety } from '../../apps/server/src/commerce/eligibility.ts'
import { strictCap } from '../../apps/server/src/commerce/projection.ts'

const diets: Diet[] = ['jain', 'veg', 'eggetarian', 'nonveg']
it.each(diets)('intersects %s with every additional diet', (diet) => {
  for (const extra of diets)
    expect(intersect({ diet }, { diet: extra }).diet).toBe(
      diets[Math.min(diets.indexOf(diet), diets.indexOf(extra))],
    )
})
it('keeps tighter hard caps and normalized allergen union', () => {
  expect(
    intersect(
      normalize({ max_total: 1.15, min_spice: 4, max_eta_minutes: 18, allergens: ['peanuts'] }),
      normalize({
        max_total: 500,
        min_spice: 1,
        max_eta_minutes: 16,
        allergens: ['peanut', 'tree nuts'],
      }),
    ),
  ).toEqual({
    max_total: 115,
    min_spice: 4,
    max_eta_minutes: 16,
    allergens: ['peanut', 'tree_nut'],
  })
})
it('unresolved exclusions require a meaningful resolution and cannot remove a known exclusion', () => {
  const policy = merge({}, false, { action: 'restrict', limits: { allergens: ['soy', 'mystery'] } })
  expect(policy.blocked).toBe(true)
  for (const limits of [{ allergens: [] }, { allergens: ['unclear'] }, { diet: 'veg' as const }])
    expect(() =>
      merge(policy.limits, true, { action: 'restrict', resolve_block: true, limits }),
    ).toThrow()
  expect(
    merge(policy.limits, true, {
      action: 'restrict',
      resolve_block: true,
      limits: { allergens: ['milk'] },
    }),
  ).toEqual({ blocked: false, limits: { allergens: ['dairy', 'soy'] } })
})
it('normalizes equivalent keys, omitted defaults and aliases while binding quantity', () => {
  const a = fingerprint({ dish_id: 'D0001', limits: { allergens: ['soy', 'peanuts'] } })
  expect(
    a.equals(
      fingerprint({
        dish_id: 'D0001',
        action: 'add',
        quantity: 1,
        limits: { allergens: ['peanut', 'soy'] },
      }),
    ),
  ).toBe(true)
  expect(
    a.equals(
      fingerprint({ dish_id: 'D0001', quantity: 2, limits: { allergens: ['soy', 'peanut'] } }),
    ),
  ).toBe(false)
})
it('rejects precision, overflow and zero strict cap', () => {
  expect(strictCap(300)).toBe(29999)
  expect(amount(30000)).toBe(300)
  for (const value of [2147483648, 0.1, -1]) expect(() => amount(value)).toThrow()
  expect(() => strictCap(0)).toThrow()
  expect(Edit.safeParse({ action: 'restrict', limits: { max_total: 0.001 } }).success).toBe(false)
})
it('rejects missing, unknown or contradictory catalogue metadata', () => {
  for (const allergens of [undefined, ['unclear'], ['egg']])
    expect(
      safety(
        { allergens: allergens as string[], veg_type: 'veg', jain_friendly: false },
        { diet: 'nonveg', allergens: [] },
      ),
    ).toContain('UNKNOWN_SAFETY')
})
it('rejects invalid edit combinations', () => {
  for (const edit of [
    { action: 'restrict', limits: {} },
    { action: 'restrict', block: true, resolve_block: true },
    { action: 'set', dish_id: 'D0001', cart_version: 1 },
    { action: 'remove', dish_id: 'D0001', cart_version: 0, quantity: 1 },
    { action: 'swap', dish_id: 'D0001', cart_version: 1 },
    { action: 'replace_cart', dish_id: 'D0001' },
    { action: 'add', dish_id: 'D0001', approved: true },
  ])
    expect(Edit.safeParse(edit).success).toBe(false)
})
