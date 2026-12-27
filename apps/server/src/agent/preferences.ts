import { transaction, type Database } from '@twiggy/db/pool'

export type UsualItem = {
  dish_id: string
  name: string
  quantity: number
}

export type UsualOrderResult =
  | { status: 'OPTED_OUT' }
  | { status: 'NO_HISTORY' }
  | {
      status: 'FOUND'
      order_id: string
      restaurant_id: string
      restaurant_name: string
      items: UsualItem[]
    }

/**
 * Opt-in preference memory (G2).
 * - Strictly scoped by authenticated user_id (zero cross-user access).
 * - Requires profiles.memory_enabled = true; never surfaces history when opted out.
 * - Reads only DELIVERED orders; never invents preferences or authorizes checkout.
 * - Callers MUST re-validate every item through Commerce get_menu/eligibility
 *   so remembered preferences never override current hard diet/allergen/budget rules.
 */
export async function readUsualOrder(db: Database, userId: string): Promise<UsualOrderResult> {
  return transaction(db, async (c) => {
    const profile = (
      await c.query('SELECT memory_enabled FROM profiles WHERE user_id=$1', [userId])
    ).rows[0]
    if (!profile?.memory_enabled) return { status: 'OPTED_OUT' }

    const order = (
      await c.query(
        `SELECT o.id, o.restaurant_id, r.name AS restaurant_name
         FROM orders o
         JOIN restaurants r ON r.id = o.restaurant_id
         WHERE o.user_id = $1 AND o.status = 'DELIVERED'
         ORDER BY o.created_at DESC
         LIMIT 1`,
        [userId],
      )
    ).rows[0]
    if (!order) return { status: 'NO_HISTORY' }

    const items = (
      await c.query(
        `SELECT dish_id, name, quantity
         FROM order_items
         WHERE order_id = $1
         ORDER BY dish_id`,
        [order.id],
      )
    ).rows.map((r) => ({
      dish_id: String(r.dish_id),
      name: String(r.name),
      quantity: Number(r.quantity),
    }))
    if (!items.length) return { status: 'NO_HISTORY' }

    return {
      status: 'FOUND',
      order_id: String(order.id),
      restaurant_id: String(order.restaurant_id),
      restaurant_name: String(order.restaurant_name),
      items,
    }
  })
}

export function formatUsualReply(
  result: UsualOrderResult,
  eligibleNames: string[],
  blockedNames: string[],
): string {
  if (result.status === 'OPTED_OUT') {
    return 'Preference memory is turned off. Enable it in your profile to recall your usual order, or tell me which dish you would like.'
  }
  if (result.status === 'NO_HISTORY') {
    return 'No delivered order is on file yet for your usual. Which dish would you like?'
  }
  if (blockedNames.length > 0) {
    return `Your last delivered order from ${result.restaurant_name} (${blockedNames.join(', ')}) no longer meets your current dietary, allergen, availability or budget restrictions. Which eligible dish would you like instead?`
  }
  return `Your usual delivered order from ${result.restaurant_name} is ${eligibleNames.join(', ')}. Would you like me to add or preview it? No order has been placed.`
}
