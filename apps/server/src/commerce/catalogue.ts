import { type Connection, databaseTime } from '@twiggy/db/pool'
import {
  Menu,
  MenuQuery,
  Results,
  Search,
  Limits,
  Paise,
  toRupees,
  type Dish,
  type Restaurant,
  type ToolInput,
} from '@twiggy/contracts'
import type { z } from 'zod'
import { Problem } from '../auth/credentials.ts'
import type { Principal } from '../auth/grants.ts'
import { open } from './hours.ts'
import { travel } from './eta.ts'
import { type Basket, type Item, type Policy, project } from './projection.ts'
import { safeName, cityLabel, cuisineLabel } from './labels.ts'

type Place = {
  id: string
  name: string
  city: string
  cuisine: string
  rating: number
  lat: number
  lng: number
  hours: string
  is_open: boolean
}
type Food = Item & { name: string; rating: number }
type Data = {
  profile: Policy & { city: string; lat: number | null; lng: number | null; source: string }
  basket: Basket
  places: { place: Place; foods: Food[] }[]
}
type Result = z.output<typeof Results>['restaurants'][number]
const normalized = (x: string) => x.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()
const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
export const dishOrder = (a: Dish, b: Dish) =>
  a.eta_minutes - b.eta_minutes || b.rating - a.rating || order(a.dish_id, b.dish_id)
export const restaurantOrder = (a: Result, b: Result) =>
  a.projected_eta_minutes - b.projected_eta_minutes ||
  b.restaurant.rating - a.restaurant.rating ||
  order(a.restaurant.restaurant_id, b.restaurant.restaurant_id)

// A single statement binds the profile, current owned basket and live catalogue to one MVCC snapshot.
// Never select descriptions, addresses, credentials or owner IDs into the result.
const sql = `WITH subject AS (
 SELECT p.city,p.diet,p.allergens,p.budget,p.location_source AS source,
 CASE WHEN p.location_source='CENTROID' THEN (SELECT avg(lat) FROM restaurants WHERE lower(city)=lower(trim(p.city))) ELSE p.lat END lat,
 CASE WHEN p.location_source='CENTROID' THEN (SELECT avg(lng) FROM restaurants WHERE lower(city)=lower(trim(p.city))) ELSE p.lng END lng
 FROM profiles p WHERE p.user_id=$1
), active AS (SELECT id,version,policy_revision,restaurant_id,policy_blocked,constraints FROM carts WHERE user_id=$1 AND state='ACTIVE')
SELECT to_jsonb(s) AS profile,to_jsonb(a) AS cart,
 jsonb_build_object('blocked',coalesce(a.policy_blocked,false),'limits',coalesce(a.constraints,'{}'),
 'lines',coalesce((SELECT jsonb_agg(jsonb_build_object('quantity',i.quantity,'observed',i.observed_price,'dish',to_jsonb(d)) ORDER BY i.dish_id) FROM cart_items i JOIN dishes d ON d.id=i.dish_id WHERE i.cart_id=a.id),'[]')) AS basket,
 coalesce((SELECT jsonb_agg(jsonb_build_object('place',jsonb_build_object('id',r.id,'name',r.name,'city',r.city,'cuisine',r.cuisine,
 'rating',r.rating,'lat',r.lat,'lng',r.lng,'is_open',r.is_open,'hours',to_char(r.opens,'HH24:MI')||'-'||to_char(r.closes,'HH24:MI')),
 'foods',(SELECT jsonb_agg(to_jsonb(d) ORDER BY d.id) FROM dishes d WHERE d.restaurant_id=r.id)))
 FROM restaurants r WHERE CASE WHEN $2::text IS NULL THEN lower(r.city)=lower(trim(s.city)) ELSE r.id=coalesce(nullif($2,''),a.restaurant_id) END),'[]') AS places
FROM subject s LEFT JOIN active a ON true`
export async function load(c: Connection, subject: Principal, id?: string) {
  const row = (await c.query(sql, [subject.user, id ?? null])).rows[0]
  if (!row) throw new Problem(404, 'PROFILE_MISSING')
  const data = row as unknown as Omit<Data, 'basket'> & {
    cart: null | {
      id: string
      version: number
      restaurant_id: string | null
      policy_revision: number
    }
    basket: Omit<Basket, 'lines'> & {
      lines: Array<{ quantity: number; dish: Food; observed: number }>
    }
  }
  data.basket.limits = Limits.extend({ max_total: Paise.optional() }).parse(data.basket.limits)
  return data
}
export function evaluate(data: Data, input: Search, now: Date, inspect = false) {
  const { profile, basket } = data
  const menus: z.output<typeof Menu>[] = []
  const restaurants: Result[] = []
  const text = normalized(input.query ?? '')
  for (const { place: r, foods } of data.places) {
    const city = cityLabel(r.city),
      cuisine = cuisineLabel(r.cuisine)
    const local =
      city !== 'Unknown' &&
      normalized(city) === normalized(profile.city) &&
      profile.source !== 'UNSERVED'
    const centroid = profile.source === 'CENTROID'
    const destination =
      local &&
      (centroid || profile.source === 'PIN') &&
      profile.lat !== null &&
      profile.lng !== null
        ? { lat: profile.lat, lng: profile.lng }
        : null
    const minutes = travel(r, destination)
    const restaurant: Restaurant = {
      restaurant_id: r.id,
      name: safeName(r.name, r.id),
      city,
      cuisine,
      rating: r.rating,
      open_hours: r.hours,
      is_open: open(r.is_open, r.hours, now),
      fee: 0,
      summary: `${cuisine} · ${city} · ${r.rating}/5`,
    }
    if (input.cuisine !== undefined && normalized(input.cuisine) !== normalized(cuisine)) continue
    if (r.rating < (input.min_rating ?? 0)) continue
    const dishes: Dish[] = []
    const candidates: Result[] = []
    for (const food of foods ?? []) {
      const name = safeName(food.name, food.id)
      if (!normalized(restaurant.name).includes(text) && !normalized(name).includes(text)) continue
      const result = project(food, input, profile, basket, minutes)
      const reasons = result.reasons
      if (!local) reasons.push('NONLOCAL')
      if (!restaurant.is_open) reasons.push('CLOSED')
      const eligible = !reasons.length
      if (!eligible && !inspect) continue
      const price = toRupees(food.price)
      const amount = reasons.includes('OVERFLOW')
        ? 'Total unavailable'
        : `₹${toRupees(result.total).toFixed(2)} projected`
      const timing =
        result.eta === null
          ? 'ETA unavailable'
          : `${result.eta} min${centroid ? ' (city centroid estimate)' : ''}`
      const dish: Dish = {
        dish_id: food.id,
        name,
        veg_type: food.veg_type,
        jain_friendly: food.jain_friendly,
        spice_level: food.spice_level,
        allergens: food.allergens,
        price,
        prep_minutes: food.prep_minutes,
        rating: food.rating,
        available: food.available && restaurant.is_open && local && minutes !== null,
        eta_minutes: result.eta ?? 0,
        eligible,
        reasons,
        summary: `${food.veg_type} · ${input.quantity ?? 1} × ₹${price.toFixed(2)} · ${amount} · ${timing}`,
      }
      dishes.push(dish)
      if (eligible)
        candidates.push({
          restaurant,
          best_match: dish,
          projected_total: toRupees(result.total),
          projected_eta_minutes: dish.eta_minutes,
        })
    }
    if (inspect) menus.push({ restaurant, dishes })
    const best = candidates.sort((a, b) => dishOrder(a.best_match, b.best_match))[0]
    if (best) restaurants.push(best)
  }
  return { menus, restaurants: restaurants.sort(restaurantOrder) }
}
export async function search(c: Connection, p: Principal, query: Search, clock?: () => Date) {
  const input = Search.parse(query)
  const data = await load(c, p)
  const { restaurants } = evaluate(data, input, await databaseTime(c, clock))
  return Results.parse({ restaurants })
}
export async function menu(
  c: Connection,
  p: Principal,
  query: ToolInput<'get_menu'>,
  clock?: () => Date,
) {
  const { restaurant_id, ...input } = MenuQuery.parse(query)
  const data = await load(c, p, restaurant_id)
  if (!data.places.length) throw new Problem(404, 'UNKNOWN_RESTAURANT')
  return Menu.parse(evaluate(data, input, await databaseTime(c, clock), true).menus[0])
}
