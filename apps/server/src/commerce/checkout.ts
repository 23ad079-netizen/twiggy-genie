import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { Place, Placement, Id } from '@twiggy/contracts'
import { databaseTime, transaction, type Database, type Connection } from '@twiggy/db/pool'
import { Problem, digest } from '../auth/credentials.ts'
import type { Authenticate } from './cart.ts'
import { current, snapshot, lockCheckout, highValue, issueQuote, type Contents } from './preview.ts'
import { firstDeadline, readTracking } from './orders.ts'

async function createOrder(c: Connection, contents: Contents, confirmation: string, now: Date) {
  const id = randomUUID()
  await c.query(
    `INSERT INTO orders(id,user_id,cart_id,confirmation_id,restaurant_id,status,address_snapshot,subtotal,fee,total,eta_minutes,next_due_at,created_at,updated_at)
 VALUES($1,$2,$3,$4,$5,'PLACED',$6,$7,$8,$9,$10,$11,$12,$12)`,
    [
      id,
      contents.owner,
      contents.cart_id,
      confirmation,
      contents.restaurant.id,
      contents.destination,
      contents.subtotal,
      contents.fee,
      contents.total,
      contents.eta_minutes,
      firstDeadline(now),
      now,
    ],
  )
  for (const line of contents.lines) {
    await c.query(
      'INSERT INTO order_items(order_id,dish_id,restaurant_id,name,unit_price,quantity,line_total) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [id, line.id, contents.restaurant.id, line.name, line.price, line.quantity, line.line_total],
    )
  }
  await c.query(
    "INSERT INTO order_status_history(order_id,seq,status,actor,occurred_at) VALUES($1,1,'PLACED','USER',$2)",
    [id, now],
  )
  const closed = await c.query(
    "UPDATE carts SET state='CHECKED_OUT' WHERE id=$1 AND user_id=$2 AND state='ACTIVE' AND version=$3 RETURNING id",
    [contents.cart_id, contents.owner, contents.cart_version],
  )
  if (closed.rows.length !== 1) throw new Problem(409, 'STALE_CART')
  return id
}
export async function placeOrder(
  db: Database,
  auth: Authenticate,
  input: unknown,
  clock?: () => Date,
  trustedTurn?: string,
): Promise<Placement> {
  const parsed = Place.safeParse(input)
  if (!parsed.success) throw new Problem(400, 'INVALID_INPUT')
  const { confirmation_id, approved, request_id } = parsed.data
  const key = request_id?.toLowerCase()
  const verifier = digest(confirmation_id)
  const fingerprint = digest(JSON.stringify([confirmation_id, approved ?? true]))
  const result = await transaction(db, async (c) => {
    const p = await auth(c)
    const user = p.user
    const genie = p.purpose === 'GENIE'
    if (genie && p.approval && key === p.approval.key) trustedTurn = p.approval.turn
    if (genie && (!Id.safeParse(trustedTurn).success || approved !== true))
      throw new Problem(403, 'APPROVAL_REQUIRED')
    if (key) {
      await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        `${user}/place/${key}`,
      ])
      const saved = (
        await c.query(
          "SELECT payload_digest,outcome,order_id FROM requests WHERE user_id=$1 AND operation='PLACE_ORDER' AND key=$2 FOR UPDATE",
          [user, key],
        )
      ).rows[0]
      if (saved) {
        await auth(c)
        if (!fingerprint.equals(saved.payload_digest as Buffer))
          throw new Problem(409, 'IDEMPOTENCY_CONFLICT')
        if (saved.outcome !== 'PLACED') throw new Problem(409, 'REPREVIEW_REQUIRED')
        return Placement.parse({
          result: 'PLACED',
          order: await readTracking(c, user, String(saved.order_id)),
        })
      }
    }
    const locked = await lockCheckout(c, user)
    const q = locked?.live
    if (!locked || !q || !verifier.equals(q.digest as Buffer))
      throw new Problem(409, 'INVALID_CONFIRMATION')
    const expires = q.expires_at as Date
    const deny = async (code: string, status = 409) => {
      await c.query(
        "UPDATE confirmations SET state=$1 WHERE id=$2 AND user_id=$3 AND state='LIVE'",
        [code === 'EXPIRED' ? 'EXPIRED' : 'VOID', q.id, user],
      )
      return new Problem(status, code)
    }
    if ((await databaseTime(c, clock)) >= expires) return deny('EXPIRED')
    const extra = q.stage === 'EXTRA'
    if (approved === false || (extra && approved !== true)) return deny('APPROVAL_REQUIRED')
    let contents: Contents
    try {
      contents = await current(c, p, locked, clock)
    } catch (e) {
      if (e instanceof Problem) return deny(e.message, e.status)
      throw e
    }
    if (
      Number(q.cart_version) !== contents.cart_version ||
      q.profile_revision !== contents.profile_revision ||
      Number(q.policy_revision) !== contents.policy_revision ||
      !isDeepStrictEqual(q.snapshot, snapshot(contents, expires, q.prior_id as string | null))
    )
      return deny('STALE_QUOTE')
    if (extra) {
      const prior = (
        await c.query(
          `SELECT f.snapshot,f.created_at FROM confirmations f JOIN approval_events a ON a.confirmation_id=f.id AND a.user_id=f.user_id
 WHERE f.id=$1 AND f.user_id=$2 AND f.cart_id=$3 AND f.stage='FINAL' AND f.state='USED' AND f.expires_at=$4 AND f.used_at<=$5 FOR UPDATE OF f`,
          [q.prior_id, user, q.cart_id, expires, q.created_at],
        )
      ).rows[0]
      if (
        !prior ||
        !highValue(contents.total) ||
        !isDeepStrictEqual(prior.snapshot, snapshot(contents, expires, null)) ||
        expires.getTime() - (prior.created_at as Date).getTime() !== 300000
      )
        return deny('STALE_QUOTE')
    } else if (expires.getTime() - (q.created_at as Date).getTime() !== 300000)
      return deny('STALE_QUOTE')
    await auth(c)
    const now = await databaseTime(c, clock)
    if (now >= expires) return deny('EXPIRED')
    const consumed = await c.query(
      `UPDATE confirmations SET state='USED',used_at=$1
 WHERE id=$2 AND user_id=$3 AND cart_id=$4 AND state='LIVE' AND digest=$5 AND expires_at>$1
 AND ($6::boolean OR expires_at>clock_timestamp()) RETURNING id`,
      [now, q.id, user, q.cart_id, verifier, clock !== undefined],
    )
    if (consumed.rows.length !== 1) return deny('EXPIRED')
    await c.query(
      'INSERT INTO approval_events(user_id,confirmation_id,source,turn_id,approved_at) VALUES($1,$2,$3,$4,$5)',
      [user, q.id, genie ? 'GENIE' : 'HOST', genie ? trustedTurn : randomUUID(), now],
    )
    const challenge = !extra && highValue(contents.total)
    const quote = challenge ? await issueQuote(c, contents, now, expires, String(q.id)) : null
    const order = challenge ? null : await createOrder(c, contents, String(q.id), now)
    if (key)
      await c.query(
        `INSERT INTO requests(user_id,operation,key,payload_digest,outcome,cart_id,order_id,result_version)
 VALUES($1,'PLACE_ORDER',$2,$3,$4,$5,$6,$7)`,
        [
          user,
          key,
          fingerprint,
          challenge ? 'EXTRA_REQUIRED' : 'PLACED',
          q.cart_id,
          order,
          contents.cart_version,
        ],
      )
    await auth(c)
    return Placement.parse(
      quote
        ? { result: 'EXTRA_REQUIRED', quote }
        : { result: 'PLACED', order: await readTracking(c, user, String(order)) },
    )
  })
  if (result instanceof Problem) throw result
  return result as Placement
}
