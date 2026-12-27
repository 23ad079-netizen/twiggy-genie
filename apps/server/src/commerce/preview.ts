import { databaseTime, transaction, type Connection, type Database } from '@twiggy/db/pool'
import { Quote, Preview, toPaise } from '@twiggy/contracts'
import { Problem, opaque, digest } from '../auth/credentials.ts'
import type { Principal } from '../auth/grants.ts'
import type { Authenticate } from './cart.ts'
import { viewCart } from './pricing.ts'

export const highValue = (paise: number) => paise > 200000
export async function lockCheckout(c: Connection, user: string) {
  const profile = (
    await c.query(
      'SELECT revision,address,city,lat,lng,location_source FROM profiles WHERE user_id=$1 FOR UPDATE',
      [user],
    )
  ).rows[0]
  if (!profile) throw new Problem(404, 'PROFILE_MISSING')
  const cart = (
    await c.query(
      "SELECT id,restaurant_id,version,policy_revision,constraints FROM carts WHERE user_id=$1 AND state='ACTIVE' FOR UPDATE",
      [user],
    )
  ).rows[0]
  if (!cart) return null
  // Use the same unrounded city coordinates as catalogue eligibility.
  if (profile.location_source === 'CENTROID') {
    const centroid = (
      await c.query(
        `SELECT avg(lat) lat,avg(lng) lng FROM
 (SELECT lat,lng FROM restaurants WHERE lower(city)=lower(trim($1)) ORDER BY id FOR SHARE) places`,
        [profile.city],
      )
    ).rows[0]
    Object.assign(profile, centroid)
  }
  const restaurant = (
    await c.query('SELECT id,revision FROM restaurants WHERE id=$1 FOR SHARE', [cart.restaurant_id])
  ).rows[0]
  const lines = (
    await c.query(
      `SELECT d.id,d.revision,d.price,d.name,i.observed_price,i.quantity
 FROM cart_items i JOIN dishes d ON d.id=i.dish_id WHERE cart_id=$1 ORDER BY d.id FOR UPDATE OF d,i`,
      [cart.id],
    )
  ).rows
  const confirmations = (
    await c.query(
      "SELECT * FROM confirmations WHERE cart_id=$1 AND user_id=$2 AND state='LIVE' FOR UPDATE",
      [cart.id, user],
    )
  ).rows
  return { profile, cart, restaurant, lines, live: confirmations[0] }
}
export type Locked = NonNullable<Awaited<ReturnType<typeof lockCheckout>>>
export async function current(c: Connection, p: Principal, locked: Locked, clock?: () => Date) {
  const cart = await viewCart(c, p, clock)
  const issue = cart.blockers[0]
  if (issue) throw new Problem(['CLOSED', 'EMPTY_CART'].includes(issue) ? 409 : 422, issue)
  if (
    cart.policy_blocked ||
    !cart.items.length ||
    cart.eta_minutes === null ||
    !locked.restaurant ||
    cart.items.some((i) => !i.dish.eligible)
  )
    throw new Problem(422, 'UNSAFE_CART')
  const { revision, ...destination } = locked.profile
  const lines = locked.lines.map((row) => ({
    id: row.id,
    name: row.name,
    revision: row.revision,
    price: row.price,
    quantity: row.quantity,
    observed_price: row.observed_price,
    line_total: Number(row.price) * Number(row.quantity),
  }))
  const total = toPaise(cart.total)
  return {
    v: 1,
    owner: p.user,
    cart_id: cart.cart_id,
    cart_version: cart.version,
    profile_revision: revision,
    policy_revision: cart.policy_revision,
    destination,
    restaurant: locked.restaurant,
    lines,
    constraints: locked.cart.constraints,
    cart,
    subtotal: toPaise(cart.subtotal),
    fee: toPaise(cart.fee),
    total,
    eta_minutes: cart.eta_minutes,
  }
}
export type Contents = Awaited<ReturnType<typeof current>>
export function snapshot(contents: Contents, expires: Date, prior: string | null) {
  return { contents, stage: prior ? 'EXTRA' : 'FINAL', prior, expires: expires.toISOString() }
}
export async function issueQuote(
  c: Connection,
  contents: Contents,
  now: Date,
  expires: Date,
  prior: string | null,
) {
  const secret = opaque()
  const bound = snapshot(contents, expires, prior)
  await c.query(
    `INSERT INTO confirmations(user_id,cart_id,cart_version,profile_revision,policy_revision,snapshot,digest,stage,state,expires_at,prior_id,created_at,updated_at)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,'LIVE',$9,$10,$11,$11)`,
    [
      contents.owner,
      contents.cart_id,
      contents.cart_version,
      contents.profile_revision,
      contents.policy_revision,
      bound,
      digest(secret),
      bound.stage,
      expires,
      prior,
      now,
    ],
  )
  return Quote.parse({
    cart: contents.cart,
    confirmation_id: secret,
    expires_at: bound.expires,
    stage: bound.stage,
    requires_extra: highValue(contents.total),
    delivery_summary:
      contents.destination.location_source === 'PIN'
        ? 'Saved delivery pin'
        : 'City centroid estimate',
  })
}
export async function previewOrder(
  db: Database,
  auth: Authenticate,
  input: unknown,
  clock?: () => Date,
) {
  const parsed = Preview.safeParse(input)
  if (!parsed.success) throw new Problem(400, 'INVALID_INPUT')
  const result = await transaction(db, async (c) => {
    const p = await auth(c)
    const locked = await lockCheckout(c, p.user)
    if (!locked) throw new Problem(409, 'EMPTY_CART')
    if (
      parsed.data.cart_version !== undefined &&
      parsed.data.cart_version !== Number(locked.cart.version)
    )
      throw new Problem(409, 'STALE_CART')
    if (locked.live)
      await c.query("UPDATE confirmations SET state='VOID' WHERE id=$1", [locked.live.id])
    let contents: Contents
    try {
      contents = await current(c, p, locked, clock)
    } catch (err) {
      if (err instanceof Problem) return err
      throw err
    }
    await auth(c)
    const now = await databaseTime(c, clock)
    return issueQuote(c, contents, now, new Date(now.getTime() + 300000), null)
  })
  if (result instanceof Problem) throw result
  return result
}
