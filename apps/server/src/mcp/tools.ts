import { McpServer } from '@modelcontextprotocol/server'
import { tools, type ToolName, Search, MenuQuery, OrderRef } from '@twiggy/contracts'
import { transaction, type Database } from '@twiggy/db/pool'
import type { z } from 'zod'
import { Problem } from '../auth/credentials.ts'
import { editCart, type Authenticate } from '../commerce/cart.ts'
import { search, menu } from '../commerce/catalogue.ts'
import { read } from '../routes/cart.ts'
import { previewOrder } from '../commerce/preview.ts'
import { placeOrder } from '../commerce/checkout.ts'
import { trackOrder, cancelOrder } from '../commerce/orders.ts'

const limits =
  'Optional limits tighten diet, allergens, max_total (INR, two decimals), max_eta_minutes (positive integer) or min_spice (0–5). Persist via restrict.'
const projection = `Optional quantity 1–99 (default 1), basket_mode new (default) or append. ETA in minutes, price in INR. ${limits}`
const guide: Record<ToolName, string> = {
  search_restaurants: `Profile city. Optional literal query, veg (false never relaxes diet), min_rating 0–5, unit max_price and cuisine (South Indian, North Indian, Chinese, Biryani, Street Food, Healthy, Desserts, Seafood). Example {"quantity":2,"veg":true}. ${projection}`,
  get_menu: `Require restaurant_id e.g. R001. Inspect eligible and reasons, zero ETA alone is insufficient. ${projection}`,
  add_to_cart: `Require dish_id except restrict. Optional request_id UUID for retry. Use quantity 1–99, required on set and omitted on remove. Swap needs replace_dish_id and inherits quantity. replace_cart starts over. restrict needs limits or block=true, resolve_block only with clarification. On stale version read cart again. ${limits}`,
  view_cart: 'No arguments. INR totals and ETA minutes, review blockers before preview.',
  preview_order:
    'Optional expected cart_version. Five-minute validity. Never put confirmation_id in a URL.',
  place_order:
    'Require confirmation_id. FINAL submission attests approval unless approved=false. Above INR 2000 use the fresh EXTRA ID with approved=true. Optional request_id UUID, reuse only for identical retry. If lost challenge, preview and approve anew.',
  track_order: 'Require order_id UUID. ETA minutes. Consult can_cancel.',
  cancel_order: 'Require order_id UUID. Only PLACED or ACCEPTED. Repeat cancellation is safe.',
}

export function commerceServer(db: Database, auth: Authenticate, clock?: () => Date) {
  const server = new McpServer({ name: 'twiggy-genie', version: '0.7.0' })
  const handlers: Record<ToolName, (args: unknown) => Promise<unknown>> = {
    search_restaurants: (args) =>
      transaction(db, async (c) => search(c, await auth(c), Search.parse(args), clock)),
    get_menu: (args) =>
      transaction(db, async (c) => menu(c, await auth(c), MenuQuery.parse(args), clock)),
    add_to_cart: (args) => editCart(db, auth, args, clock),
    view_cart: () => read(db, auth, clock),
    preview_order: (args) => previewOrder(db, auth, args, clock),
    place_order: (args) => placeOrder(db, auth, args, clock),
    track_order: (args) => trackOrder(db, auth, OrderRef.parse(args).order_id, clock),
    cancel_order: (args) => cancelOrder(db, auth, OrderRef.parse(args).order_id, clock),
  }
  for (const name of Object.keys(tools) as ToolName[]) {
    const spec = tools[name]
    server.registerTool(
      name,
      {
        ...spec,
        description: [spec.description, guide[name]].join(' '),
        inputSchema: spec.inputSchema as z.ZodObject,
        outputSchema: spec.outputSchema as z.ZodObject,
      },
      async (args) => {
        try {
          const result = await handlers[name](spec.inputSchema.parse(args))
          const structuredContent = spec.outputSchema.parse(result)
          return {
            structuredContent,
            content: [{ type: 'text' as const, text: JSON.stringify(structuredContent) }],
          }
        } catch (e) {
          const status = e instanceof Problem ? e.status : 503
          const error = {
            code: e instanceof Problem ? e.message : 'UNAVAILABLE',
            status,
            retryable: status === 503 || status === 429,
          }
          return {
            isError: true,
            structuredContent: { error },
            content: [{ type: 'text' as const, text: JSON.stringify({ error }) }],
          }
        }
      },
    )
  }
  return server
}
