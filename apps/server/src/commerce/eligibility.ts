import { Diet, KnownAllergen, type Dish } from '@twiggy/contracts'
import { restrictions } from '../profiles.ts'

export type Safety = Pick<Dish, 'veg_type' | 'allergens' | 'jain_friendly'>
export type Rule = { diet?: Diet | undefined; allergens?: string[] | undefined }
export function safety(d: Safety, profile: Required<Rule>, additional: Rule[] = []): string[] {
  const reasons = new Set<string>()
  const kind = d.veg_type
  if (
    !Diet.safeParse(profile.diet).success ||
    !Array.isArray(profile.allergens) ||
    !['veg', 'egg', 'nonveg'].includes(kind) ||
    typeof d.jain_friendly !== 'boolean' ||
    (kind !== 'veg' && d.jain_friendly) ||
    !Array.isArray(d.allergens) ||
    !d.allergens.every((x) => KnownAllergen.safeParse(x).success) ||
    (kind === 'veg' && d.allergens.some((x) => x === 'egg' || x === 'shellfish'))
  )
    return ['UNKNOWN_SAFETY']
  const exposure = new Set(d.allergens)
  if (kind === 'egg') exposure.add('egg')
  for (const rule of [profile, ...additional]) {
    const diet = rule.diet
    if (
      diet !== undefined &&
      !(
        diet === 'nonveg' ||
        (diet === 'eggetarian' && kind !== 'nonveg') ||
        (diet === 'veg' && kind === 'veg') ||
        (diet === 'jain' && kind === 'veg' && d.jain_friendly)
      )
    )
      reasons.add('DIET')
    if (rule.allergens === undefined) continue
    if (!Array.isArray(rule.allergens) || !rule.allergens.every((x) => typeof x === 'string')) {
      reasons.add('UNKNOWN_SAFETY')
      continue
    }
    const policy = restrictions(rule.allergens)
    if (policy.blocked) reasons.add('UNRESOLVED_ALLERGEN')
    if (policy.tags.some((x) => exposure.has(x))) reasons.add('ALLERGEN')
  }
  return [...reasons]
}
