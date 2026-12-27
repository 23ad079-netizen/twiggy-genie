import { z } from 'zod'
import {
  Text,
  Diet,
  Money,
  Spice,
  Rating,
  Quantity,
  Allergens,
  DishId,
  RestaurantId,
  Count,
} from './primitives.ts'
export const Limits = z.strictObject({
  diet: Diet.optional(),
  allergens: Allergens.optional(),
  max_total: Money.optional(),
  max_eta_minutes: z.int().positive().optional(),
  min_spice: Spice.optional(),
})
const projection = {
  quantity: Quantity.optional(),
  basket_mode: z
    .enum(['new', 'append'])
    .describe('New hypothetical basket (default) or append to current cart')
    .optional(),
  limits: Limits.optional(),
}
export const Search = z.strictObject({
  ...projection,
  query: Text.optional(),
  cuisine: Text.optional(),
  veg: z.boolean().describe('Additional veg filter only').optional(),
  min_rating: Rating.optional(),
  max_price: Money.describe('Per-unit cap in INR').optional(),
})
export const MenuQuery = z.strictObject({ ...projection, restaurant_id: RestaurantId })
export const Restaurant = z.strictObject({
  restaurant_id: RestaurantId,
  name: Text,
  summary: Text,
  city: Text,
  cuisine: Text,
  rating: Rating,
  open_hours: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$/),
  is_open: z.boolean(),
  fee: Money,
})
export const Dish = z.strictObject({
  dish_id: DishId,
  name: Text,
  summary: Text,
  veg_type: z.enum(['veg', 'egg', 'nonveg']),
  jain_friendly: z.boolean(),
  spice_level: Spice,
  allergens: Allergens,
  price: Money,
  prep_minutes: z.int().positive(),
  rating: Rating,
  available: z.boolean(),
  eta_minutes: Count,
  eligible: z.boolean(),
  reasons: z.array(Text),
})
export const Results = z.strictObject({
  restaurants: z.array(
    z.strictObject({
      restaurant: Restaurant,
      best_match: Dish,
      projected_total: Money,
      projected_eta_minutes: Count,
    }),
  ),
})
export const Menu = z.strictObject({ restaurant: Restaurant, dishes: z.array(Dish) })
export type Restaurant = z.infer<typeof Restaurant>
export type Dish = z.infer<typeof Dish>
export type Search = z.infer<typeof Search>
