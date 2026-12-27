import type { Connection } from '@twiggy/db/pool'
import { databaseTime } from '@twiggy/db/pool'
import { Cart, Paise, toRupees } from '@twiggy/contracts'
import { Problem } from '../auth/credentials.ts'
import type { Principal } from '../auth/grants.ts'
import { restrictions } from '../profiles.ts'
import { load, evaluate } from './catalogue.ts'
import { effective } from './policy.ts'

export function amount(value: number) {
  if (!Paise.safeParse(value).success) throw new Problem(422, 'OVERFLOW')
  return toRupees(value)
}
// Empty-string selector loads only the active restaurant, including a now nonlocal cart.
export async function viewCart(c: Connection, p: Principal, clock?: () => Date, applied?: number) {
  const data = await load(c, p, '')
  const now = await databaseTime(c, clock)
  const { basket, cart, profile } = data
  const blockers = new Set<string>()
  const limits = effective(basket.limits, profile)
  const unresolved = restrictions(limits.allergens ?? []).blocked
  if (unresolved) blockers.add('UNRESOLVED_ALLERGEN')
  if (basket.blocked) blockers.add('POLICY_BLOCKED')
  if (!basket.lines.length) blockers.add('EMPTY_CART')
  let subtotal = 0,
    eta: number | null = null
  const items = basket.lines.map(({ dish, quantity, observed }, i) => {
    const place = data.places[0]?.place
    if (!place || place.id !== dish.restaurant_id) throw new Problem(409, 'MIXED_RESTAURANT')
    const lines = basket.lines.filter((_, j) => i !== j)
    // Reuse the catalogue's append calculation with this line factored out exactly once.
    const menu = evaluate(
      { profile, basket: { ...basket, lines }, places: [{ place, foods: [dish] }] },
      { quantity, basket_mode: 'append' },
      now,
      true,
    ).menus[0]
    const card = menu?.dishes[0]
    if (!card) throw new Problem(409, 'UNKNOWN_DISH')
    if (observed !== dish.price) {
      card.reasons.push('PRICE_CHANGED')
      card.eligible = false
    }
    for (const reason of card.reasons) blockers.add(reason)
    eta = card.reasons.includes('NO_LOCATION') ? null : card.eta_minutes
    const line = dish.price * quantity
    subtotal += line
    return { dish: card, quantity, line_total: amount(line) }
  })
  const total = amount(subtotal)
  return Cart.parse({
    cart_id: cart?.id ?? null,
    restaurant_id: cart?.restaurant_id ?? null,
    version: cart?.version ?? 0,
    ...(applied === undefined ? {} : { applied_version: applied }),
    policy_revision: cart?.policy_revision ?? 0,
    policy_blocked: basket.blocked || unresolved,
    items,
    subtotal: total,
    total,
    fee: 0,
    eta_minutes: eta,
    limits,
    blockers: [...blockers],
  })
}
