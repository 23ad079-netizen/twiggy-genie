import { z } from 'zod'
import { Dish, Limits } from './catalogue.ts'
import {
  ConfirmationId,
  Count,
  DishId,
  Id,
  Money,
  Quantity,
  RestaurantId,
  Text,
  Time,
} from './primitives.ts'

const version = { cart_version: Count }
const common = { request_id: Id.optional(), limits: Limits.optional() }
const line = { ...common, dish_id: DishId }
const restricted = Limits.refine(
  (value) => Object.keys(value).length > 0,
  'Specify at least one limit',
).meta({ minProperties: 1 })
const edits = [
  z.strictObject({
    ...line,
    action: z.literal('add').optional(),
    quantity: Quantity.optional(),
    cart_version: Count.optional(),
  }),
  z.strictObject({ ...line, ...version, action: z.literal('set'), quantity: Quantity }),
  z.strictObject({ ...line, ...version, action: z.literal('remove') }),
  z.strictObject({
    ...line,
    ...version,
    action: z.literal('swap'),
    replace_dish_id: DishId,
    quantity: Quantity.optional(),
  }),
  z.strictObject({
    ...line,
    ...version,
    action: z.literal('replace_cart'),
    quantity: Quantity.optional(),
  }),
  z.strictObject({
    ...common,
    action: z.literal('restrict'),
    limits: restricted,
    resolve_block: z.literal(true).optional(),
  }),
  z.strictObject({ ...common, action: z.literal('restrict'), block: z.literal(true) }),
] as const

// An object root is required for MCP discovery. Keep variant rules in JSON Schema too.
function branches(variants: readonly z.ZodObject[]) {
  return variants.map((variant) => {
    const schema = z.toJSONSchema(variant)
    delete schema.$schema
    return schema
  })
}
const variants = z.union(edits)
export const Edit = z
  .strictObject({
    ...common,
    action: z.enum(['add', 'set', 'remove', 'swap', 'replace_cart', 'restrict']).optional(),
    dish_id: DishId.optional(),
    replace_dish_id: DishId.optional(),
    quantity: Quantity.optional(),
    cart_version: Count.optional(),
    block: z.literal(true).optional(),
    resolve_block: z.literal(true).optional(),
  })
  .refine((value) => variants.safeParse(value).success, 'Incompatible edit fields')
  .meta({ anyOf: branches(edits) })
export type Edit = z.infer<typeof variants>

export const CartItem = z.strictObject({ dish: Dish, quantity: Quantity, line_total: Money })
export const Cart = z.strictObject({
  cart_id: Id.nullable(),
  version: Count,
  applied_version: Count.optional(),
  policy_revision: Count,
  policy_blocked: z.boolean(),
  restaurant_id: RestaurantId.nullable(),
  items: z.array(CartItem),
  subtotal: Money,
  fee: Money,
  total: Money,
  eta_minutes: Count.nullable(),
  limits: Limits,
  blockers: z.array(Text),
})
export const Preview = z.strictObject({ cart_version: Count.optional() })
export const Quote = z.strictObject({
  cart: Cart,
  confirmation_id: ConfirmationId,
  expires_at: Time,
  stage: z.enum(['FINAL', 'EXTRA']),
  requires_extra: z.boolean(),
  delivery_summary: Text,
})
// Browser payloads must not expose the checkout capability.
export const DisplayQuote = Quote.omit({ confirmation_id: true }).extend({ display_id: Id })
export const Place = z.strictObject({
  confirmation_id: ConfirmationId,
  approved: z.boolean().optional(),
  request_id: Id.optional(),
})
export const OrderRef = z.strictObject({ order_id: Id })
export const OrderStatus = z.enum([
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
])
export const StatusEvent = z.strictObject({ status: OrderStatus, at: Time })
export const Tracking = OrderRef.extend({
  status: OrderStatus,
  total: Money,
  eta_minutes: Count,
  history: z.array(StatusEvent),
  can_cancel: z.boolean(),
})
const placements = [
  z.strictObject({ result: z.literal('PLACED'), order: Tracking }),
  z.strictObject({
    result: z.literal('EXTRA_REQUIRED'),
    quote: Quote.extend({ stage: z.literal('EXTRA') }),
  }),
] as const
const placementVariants = z.discriminatedUnion('result', placements)
export const Placement = z
  .strictObject({
    result: z.enum(['PLACED', 'EXTRA_REQUIRED']),
    order: Tracking.optional(),
    quote: Quote.optional(),
  })
  .refine((value) => placementVariants.safeParse(value).success, 'Inconsistent placement result')
  .meta({ anyOf: branches(placements) })
export type Placement = z.infer<typeof placementVariants>
export type Cart = z.infer<typeof Cart>
export type Tracking = z.infer<typeof Tracking>
export type Quote = z.infer<typeof Quote>
export type OrderStatus = z.infer<typeof OrderStatus>
