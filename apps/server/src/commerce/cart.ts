import { isDeepStrictEqual } from 'node:util'
import { transaction, type Database, type Connection } from '@twiggy/db/pool'
import { Edit, type Cart } from '@twiggy/contracts'
import { Problem } from '../auth/credentials.ts'
import type { Principal } from '../auth/grants.ts'
import { merge, stored } from './policy.ts'
import { receipt, reserveEdit, complete, rejected, type Target } from './receipts.ts'
import { viewCart } from './pricing.ts'

export type Authenticate = (c: Connection) => Promise<Principal>
const stale = () => new Problem(409, 'STALE_CART')
async function lock(c: Connection, user: string, create: boolean) {
  const profile = (
    await c.query('SELECT revision FROM profiles WHERE user_id=$1 FOR UPDATE', [user])
  ).rows[0]
  if (!profile) throw stale()
  let row = (
    await c.query("SELECT * FROM carts WHERE user_id=$1 AND state='ACTIVE' FOR UPDATE", [user])
  ).rows[0]
  if (!row && create)
    row = (
      await c.query(
        "INSERT INTO carts(user_id,state,version,policy_revision,constraints) VALUES($1,'ACTIVE',0,0,'{}') RETURNING *",
        [user],
      )
    ).rows[0]
  if (!row) throw stale()
  return {
    id: String(row.id),
    profile: Number(profile.revision),
    version: Number(row.version),
    policy: Number(row.policy_revision),
    limits: stored.parse(row.constraints),
    blocked: row.policy_blocked === true,
    restaurant: row.restaurant_id as string | null,
  }
}
async function invalidate(c: Connection, user: string, cart: string) {
  await c.query(
    "UPDATE confirmations SET state='VOID' WHERE user_id=$1 AND cart_id=$2 AND state='LIVE'",
    [user, cart],
  )
}
type LineEdit = Exclude<Edit, { action: 'restrict' }>
async function apply(c: Connection, state: Awaited<ReturnType<typeof lock>>, e: LineEdit) {
  const id = state.id
  const rows = (
    await c.query(
      'SELECT dish_id,quantity,observed_price FROM cart_items WHERE cart_id=$1 ORDER BY dish_id FOR UPDATE',
      [id],
    )
  ).rows
  const old = rows.find((r) => r.dish_id === e.dish_id)
  const swap = e.action === 'swap' ? rows.find((r) => r.dish_id === e.replace_dish_id) : undefined
  if ((e.action === 'set' || e.action === 'remove') && !old) throw new Problem(409, 'UNKNOWN_LINE')
  if (e.action === 'swap' && (!swap || e.replace_dish_id === e.dish_id))
    throw new Problem(409, 'INVALID_SWAP')
  const ids = [...new Set([...rows.map((r) => String(r.dish_id)), e.dish_id])]
  await c.query(
    'SELECT id FROM restaurants WHERE id=$1 OR id IN (SELECT restaurant_id FROM dishes WHERE id=ANY($2::text[])) ORDER BY id FOR SHARE',
    [state.restaurant, ids],
  )
  const foods = (
    await c.query(
      'SELECT id,restaurant_id,price FROM dishes WHERE id=ANY($1::text[]) ORDER BY id FOR SHARE',
      [ids],
    )
  ).rows
  const dish = foods.find((r) => r.id === e.dish_id)
  if (!dish) throw new Problem(422, 'UNKNOWN_DISH')
  if (e.action === 'remove') {
    await c.query('DELETE FROM cart_items WHERE cart_id=$1 AND dish_id=$2', [id, e.dish_id])
    if (rows.length === 1) await c.query('UPDATE carts SET restaurant_id=NULL WHERE id=$1', [id])
    return
  }
  if (state.restaurant && dish.restaurant_id !== state.restaurant && e.action !== 'replace_cart')
    throw new Problem(409, 'MIXED_RESTAURANT')
  const quantity =
    (e.quantity ?? Number(swap?.quantity ?? 1)) +
    (e.action === 'set' || e.action === 'replace_cart' ? 0 : Number(old?.quantity ?? 0))
  if (quantity > 99) throw new Problem(422, 'QUANTITY')
  if (e.action === 'replace_cart') await c.query('DELETE FROM cart_items WHERE cart_id=$1', [id])
  if (swap)
    await c.query('DELETE FROM cart_items WHERE cart_id=$1 AND dish_id=$2', [id, swap.dish_id])
  if (state.restaurant !== dish.restaurant_id)
    await c.query('UPDATE carts SET restaurant_id=$2 WHERE id=$1', [id, dish.restaurant_id])
  const observed = e.action === 'set' ? dish.price : (old?.observed_price ?? dish.price)
  await c.query(
    `INSERT INTO cart_items(cart_id,restaurant_id,dish_id,quantity,observed_price)
 VALUES($1,$2,$3,$4,$5) ON CONFLICT(cart_id,dish_id) DO UPDATE SET quantity=excluded.quantity,observed_price=excluded.observed_price`,
    [id, dish.restaurant_id, e.dish_id, quantity, observed],
  )
}
async function stage(db: Database, authenticate: Authenticate, edit: Edit) {
  return transaction(db, async (c) => {
    const p = await authenticate(c)
    const previous = await receipt(c, p.user, edit)
    if (previous) return { user: p.user, target: previous.target }
    const state = await lock(c, p.user, true)
    const next = merge(state.limits, state.blocked, edit)
    const changed = next.blocked !== state.blocked || !isDeepStrictEqual(next.limits, state.limits)
    const increment = changed ? 1 : 0
    const target: Target = {
      cart: state.id,
      profile: state.profile,
      before: state.version,
      merged: state.version + increment,
      policyBefore: state.policy,
      policyAfter: state.policy + increment,
    }
    if (changed) {
      await c.query(
        'UPDATE carts SET constraints=$2,policy_blocked=$3,version=version+1,policy_revision=policy_revision+1 WHERE id=$1',
        [state.id, next.limits, next.blocked],
      )
      await invalidate(c, p.user, state.id)
    }
    await reserveEdit(c, p.user, edit, target)
    if (edit.action === 'restrict') await complete(c, p.user, edit, target.merged)
    await authenticate(c)
    return { user: p.user, target }
  })
}
export async function editCart(
  db: Database,
  authenticate: Authenticate,
  input: unknown,
  clock?: () => Date,
): Promise<Cart> {
  const parsed = Edit.safeParse(input)
  if (!parsed.success) throw new Problem(400, 'INVALID_EDIT')
  const edit = parsed.data as Edit
  if ((edit.limits?.max_eta_minutes ?? 0) > 2147483647) throw new Problem(400, 'INVALID_EDIT')
  const { user, target } = await stage(db, authenticate, edit)
  const outcome = await transaction(db, async (c) => {
    const p = await authenticate(c)
    if (p.user !== user) throw stale()
    const saved = await receipt(c, user, edit)
    if (edit.request_id && !saved) throw stale()
    if (saved?.done || edit.action === 'restrict')
      return viewCart(c, p, clock, saved?.applied ?? target.merged)
    // Keep deterministic business rejections distinct from interrupted attempts.
    if (edit.request_id) await c.query('SAVEPOINT item_attempt')
    try {
      const state = await lock(c, user, false)
      if (
        state.id !== target.cart ||
        state.version !== target.merged ||
        state.profile !== target.profile ||
        state.policy !== target.policyAfter ||
        (edit.cart_version !== undefined && edit.cart_version !== target.before)
      )
        throw stale()
      await apply(c, state, edit)
      const version = state.version + 1
      await c.query('UPDATE carts SET version=version+1 WHERE id=$1', [state.id])
      const result = await viewCart(c, p, clock, version)
      if (edit.action !== 'remove') {
        const violation = result.blockers.find(
          (x) => x !== 'PRICE_CHANGED' || edit.action !== 'set',
        )
        if (violation) throw new Problem(422, violation)
      }
      await invalidate(c, user, state.id)
      await complete(c, user, edit, version)
      await authenticate(c)
      return result
    } catch (error) {
      if (!edit.request_id || !(error instanceof Problem) || ![409, 422].includes(error.status))
        throw error
      await c.query('ROLLBACK TO SAVEPOINT item_attempt')
      await authenticate(c)
      await rejected(c, user, edit.request_id, error)
      return error
    }
  })
  if (outcome instanceof Problem) throw outcome
  return outcome
}
