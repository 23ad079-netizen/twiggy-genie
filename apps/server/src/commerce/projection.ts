import { Paise, Quantity, toPaise, type Search, type Diet } from '@twiggy/contracts'
import { safety, type Safety } from './eligibility.ts'
export type Item = Safety & {
  id: string
  restaurant_id: string
  price: number
  prep_minutes: number
  available: boolean
  spice_level: number
}
export type Policy = { diet: Diet; allergens: string[]; budget: number }
export type Basket = {
  blocked: boolean
  limits: NonNullable<Search['limits']>
  lines: { dish: Item; quantity: number }[]
}
// Persistent constraints and prices are paise. Search limits are INR.
export function strictCap(inr: number) {
  return Paise.parse(toPaise(inr) - 1)
}
export function project(
  dish: Item,
  query: Search,
  profile: Policy,
  basket: Basket,
  travel: number | null,
) {
  const reasons = new Set<string>()
  const limits = query.limits ?? {}
  const active = basket.limits
  if (basket.blocked) reasons.add('POLICY_BLOCKED')
  const cap = Math.min(
    Paise.parse(profile.budget),
    active.max_total === undefined ? Infinity : Paise.parse(active.max_total),
    limits.max_total === undefined ? Infinity : toPaise(limits.max_total),
  )
  const minutes = Math.min(active.max_eta_minutes ?? Infinity, limits.max_eta_minutes ?? Infinity)
  if (query.veg && dish.veg_type !== 'veg') reasons.add('DIET')
  if (query.max_price !== undefined && dish.price > toPaise(query.max_price))
    reasons.add('UNIT_PRICE')
  const lines = query.basket_mode === 'append' ? basket.lines : []
  const quantities = new Map<string, number>()
  let total = 0,
    prep = 0
  for (const line of [...lines, { dish, quantity: query.quantity ?? 1 }]) {
    const d = line.dish
    if (d.restaurant_id !== dish.restaurant_id) reasons.add('MIXED_RESTAURANT')
    if (d.available !== true) reasons.add('UNAVAILABLE')
    if (
      !Number.isInteger(d.spice_level) ||
      d.spice_level < Math.max(active.min_spice ?? 0, limits.min_spice ?? 0) ||
      d.spice_level > 5
    )
      reasons.add('SPICE')
    for (const reason of safety(d, profile, [active, limits])) reasons.add(reason)
    const count = Quantity.parse(line.quantity)
    const next = (quantities.get(d.id) ?? 0) + count
    quantities.set(d.id, next)
    if (next > 99) reasons.add('QUANTITY')
    total += Paise.parse(d.price) * count
    if (!Paise.safeParse(total).success) reasons.add('OVERFLOW')
    if (!Number.isSafeInteger(d.prep_minutes) || d.prep_minutes < 1) reasons.add('UNKNOWN_PREP')
    else prep = Math.max(prep, d.prep_minutes)
  }
  if (total > cap) reasons.add('BUDGET')
  if (travel === null) reasons.add('NO_LOCATION')
  const eta = travel === null ? null : travel + prep
  if (eta !== null && eta > minutes) reasons.add('ETA')
  return { total, eta, reasons: [...reasons] }
}
