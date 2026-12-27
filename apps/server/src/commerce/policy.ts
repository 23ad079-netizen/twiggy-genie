import {
  Diet,
  KnownAllergen,
  Paise,
  Limits,
  toPaise,
  toRupees,
  type Search,
  type Edit,
} from '@twiggy/contracts'
import { restrictions } from '../profiles.ts'
import { Problem } from '../auth/credentials.ts'
import type { Policy } from './projection.ts'

export type Rules = NonNullable<Search['limits']>
export const stored = Limits.extend({ max_total: Paise.optional() })
export function normalize(input: Rules): Rules {
  const out = { ...input }
  if (input.max_total !== undefined) out.max_total = toPaise(input.max_total)
  if (input.allergens) out.allergens = restrictions(input.allergens).tags.sort()
  return out
}
// The approved allowed sets are nested, from smallest to largest.
const diets: Diet[] = ['jain', 'veg', 'eggetarian', 'nonveg']
export function intersect(old: Rules, next: Rules): Rules {
  const out = { ...old }
  if (next.diet) {
    const a = Diet.parse(next.diet)
    out.diet = old.diet && diets.indexOf(old.diet) < diets.indexOf(a) ? old.diet : a
  }
  if (next.allergens)
    out.allergens = [...new Set([...(old.allergens ?? []), ...next.allergens])].sort()
  if (next.max_total !== undefined)
    out.max_total = Math.min(next.max_total, old.max_total ?? Infinity)
  if (next.max_eta_minutes !== undefined)
    out.max_eta_minutes = Math.min(next.max_eta_minutes, old.max_eta_minutes ?? Infinity)
  if (next.min_spice !== undefined) out.min_spice = Math.max(next.min_spice, old.min_spice ?? 0)
  return out
}
export function merge(old: Rules, blocked: boolean, edit: Edit) {
  const next = normalize(edit.limits ?? {})
  let base = old
  if (edit.action === 'restrict' && 'resolve_block' in edit && edit.resolve_block) {
    const unresolved = restrictions(old.allergens ?? []).blocked
    if (
      !blocked ||
      restrictions(next.allergens ?? []).blocked ||
      (unresolved && !next.allergens?.length) ||
      !Object.values(next).some((v) => (Array.isArray(v) ? v.length > 0 : v !== undefined))
    )
      throw new Problem(422, 'INVALID_RESOLUTION')
    if (unresolved)
      base = { ...old, allergens: old.allergens?.filter((a) => KnownAllergen.safeParse(a).success) }
    blocked = false
  }
  const limits = intersect(base, next)
  const explicit = edit.action === 'restrict' && 'block' in edit && edit.block === true
  return { limits, blocked: blocked || explicit || restrictions(limits.allergens ?? []).blocked }
}
export function effective(policy: Rules, p: Policy) {
  const result = intersect(policy, { diet: p.diet, allergens: p.allergens, max_total: p.budget })
  return { ...result, max_total: toRupees(result.max_total ?? p.budget) }
}
