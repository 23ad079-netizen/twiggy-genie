import { z } from 'zod'
import { Results, Menu, MenuQuery, Search } from './catalogue.ts'
import { Cart, Edit, OrderRef, Place, Placement, Preview, Quote, Tracking } from './commerce.ts'

function tool<I extends z.ZodObject, O extends z.ZodObject>(
  inputSchema: I,
  outputSchema: O,
  description: string,
  readOnlyHint: boolean,
) {
  return { inputSchema, outputSchema, description, annotations: { readOnlyHint } }
}

export const Empty = z.strictObject({})
export const tools = {
  search_restaurants: tool(
    Search,
    Results,
    'Search eligible restaurants. Quantity defaults to one, basket mode to new. Price in INR, ETA in minutes.',
    true,
  ),
  get_menu: tool(
    MenuQuery,
    Menu,
    'Read menu, projected eligibility and reasons for a restaurant ID.',
    true,
  ),
  add_to_cart: tool(
    Edit,
    Cart,
    'Edit one cart or persist limits with restrict. Default add one. Supply version on set, swap, remove and replace_cart.',
    false,
  ),
  view_cart: tool(Empty, Cart, 'Read current quantities, totals and blockers.', true),
  preview_order: tool(
    Preview,
    Quote,
    'Request a fresh quote, superseding earlier confirmations. Display before approval.',
    false,
  ),
  place_order: tool(
    Place,
    Placement,
    'Submit a backend confirmation after approval. EXTRA_REQUIRED requires a distinct new approval.',
    false,
  ),
  track_order: tool(
    OrderRef,
    Tracking,
    'Read current status and ordered history by order ID.',
    true,
  ),
  cancel_order: tool(OrderRef, Tracking, 'Request cancellation before preparation.', false),
} as const
export type ToolName = keyof typeof tools
export type ToolInput<K extends ToolName> = K extends 'add_to_cart'
  ? Edit
  : z.input<(typeof tools)[K]['inputSchema']>
export type ToolOutput<K extends ToolName> = K extends 'place_order'
  ? Placement
  : z.output<(typeof tools)[K]['outputSchema']>
export const ToolKey = z.enum(Object.keys(tools) as [ToolName, ...ToolName[]])
