import { z } from 'zod'
import { Cart, DisplayQuote, OrderRef, StatusEvent, Tracking } from './commerce.ts'
import {
  Count,
  EvalProfile,
  EvalToken,
  Id,
  Profile,
  ProfileInput,
  Money,
  DishId,
  RestaurantId,
  Quantity,
  Spice,
  Text,
  Time,
} from './primitives.ts'
import { Empty, ToolKey, tools } from './tools.ts'

const identity = z.strictObject({ user_id: Id })
const credentials = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(1).max(256),
})
export const ChatRequest = z.strictObject({
  turn_id: Id,
  conversation_id: Id.optional(),
  cart_version: Count.optional(),
  revision: z.int().nonnegative().optional(),
  display_id: Id.optional(),
  message: z
    .string()
    .trim()
    .min(1)
    .max(1000)
    .refine((v) => !v.includes('\0')),
})
const turn = { turn_id: Id }
export const ChatEvent = z.discriminatedUnion('type', [
  z.strictObject({
    ...turn,
    type: z.literal('turn_started'),
    conversation_id: Id,
    revision: Count,
  }),
  z.strictObject({ ...turn, type: z.literal('tool_started'), name: ToolKey }),
  z.strictObject({
    ...turn,
    type: z.literal('tool_completed'),
    name: ToolKey,
    elapsed_ms: Count,
    ok: z.boolean(),
  }),
  z.strictObject({ ...turn, type: z.literal('text_delta'), text: Text }),
  z.strictObject({ ...turn, type: z.literal('cart_changed'), cart: Cart }),
  z.strictObject({
    ...turn,
    type: z.literal('choices'),
    quantity: Quantity,
    items: z
      .array(
        z.strictObject({
          dish_id: DishId,
          name: Text,
          price: Money,
          spice_level: Spice,
          eta_minutes: Count,
          restaurant_id: RestaurantId.nullable(),
          restaurant_name: Text.optional(),
          projected_total: z.number().optional(),
          veg_type: Text.optional(),
        }),
      )
      .min(1)
      .max(3),
  }),
  z.strictObject({
    ...turn,
    type: z.literal('quote'),
    issued_at: z.string().datetime().optional(),
    quote: DisplayQuote,
  }),
  z.strictObject({ ...turn, type: z.literal('receipt'), order: Tracking }),
  z.strictObject({
    ...turn,
    type: z.literal('recovery'),
    conversation_id: Id,
    revision: Count,
    state: Text,
    operation: Text.nullable(),
    outcome: Text.nullable(),
    order_id: Id.nullable(),
    summary: Text,
  }),
  z.strictObject({ ...turn, type: z.literal('error'), code: z.string().regex(/^[A-Z_0-9]+$/) }),
  z.strictObject({ ...turn, type: z.literal('done') }),
])
export type ChatEvent = z.infer<typeof ChatEvent>
export const OrderEvent = StatusEvent.extend({ order_id: Id, seq: z.int().positive() })
const evalToken = { inputSchema: EvalProfile, outputSchema: EvalToken }
export const http = {
  'POST /api/eval/token': evalToken,
  'POST /api/signup': {
    inputSchema: credentials.extend({
      password: z.string().min(12).max(256).regex(/\S/),
      profile: ProfileInput,
    }),
    outputSchema: identity.extend({ profile: Profile }),
  },
  'POST /api/login': { inputSchema: credentials, outputSchema: identity },
  'POST /api/shopping-session/end': {
    inputSchema: z.strictObject({ confirmed: z.literal(true), cart_id: Id, cart_version: Count }),
    outputSchema: z.undefined(),
  },
  'POST /api/logout': { inputSchema: Empty, outputSchema: z.undefined() },
  'GET /api/profile': { inputSchema: Empty, outputSchema: Profile },
  'PATCH /api/profile': {
    inputSchema: ProfileInput.partial().extend({ revision: Count }),
    outputSchema: Profile,
  },
  'POST /api/mcp-token': {
    inputSchema: Empty,
    outputSchema: EvalToken.extend({ expires_at: Time }),
  },
  'POST /api/chat': { inputSchema: ChatRequest, outputSchema: ChatEvent },
  'GET /api/orders/{order_id}/events': {
    inputSchema: OrderRef.extend({ last_event_id: Count.optional() }),
    outputSchema: OrderEvent,
  },
  'GET /api/restaurants': tools.search_restaurants,
  'GET /api/restaurants/{restaurant_id}/menu': tools.get_menu,
  'GET /api/cart': tools.view_cart,
  'POST /api/cart/items': tools.add_to_cart,
  'POST /api/orders/preview': tools.preview_order,
  'POST /api/orders': tools.place_order,
  'GET /api/orders/{order_id}': tools.track_order,
  'POST /api/orders/{order_id}/cancel': tools.cancel_order,
} as const
export type HttpRequest<R extends keyof typeof http> = z.input<(typeof http)[R]['inputSchema']>
export type HttpResponse<R extends keyof typeof http> = z.output<(typeof http)[R]['outputSchema']>
