import { databaseTime, transaction, type Connection, type Database } from '@twiggy/db/pool'
import { Tracking, OrderRef, toRupees, type OrderStatus } from '@twiggy/contracts'
import { Problem } from '../auth/credentials.ts'
import type { Authenticate } from './cart.ts'

const stages: readonly OrderStatus[] = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
] as const
const offsets = [0, 15000, 45000, 90000, 150000] as const
const cancellable = (s: OrderStatus) => s === 'PLACED' || s === 'ACCEPTED'
export const firstDeadline = (start: Date) => new Date(start.getTime() + offsets[1])

export async function readTracking(c: Connection, user: string, id: string) {
  const order = (
    await c.query(
      'SELECT status,total,eta_minutes FROM orders WHERE user_id=$1 AND id=$2 FOR SHARE',
      [user, id],
    )
  ).rows[0]
  if (!order) throw new Problem(404, 'ORDER_NOT_FOUND')
  const history = (
    await c.query(
      'SELECT seq,status,occurred_at FROM order_status_history WHERE order_id=$1 ORDER BY seq',
      [id],
    )
  ).rows.map((e, i) => {
    if (e.seq !== i + 1) throw new Problem(503, 'HISTORY_GAP')
    return { status: e.status, at: (e.occurred_at as Date).toISOString() }
  })
  return Tracking.parse({
    order_id: id,
    status: order.status,
    total: toRupees(Number(order.total)),
    eta_minutes: order.eta_minutes,
    can_cancel: cancellable(order.status as OrderStatus),
    history,
  })
}
async function reconcile(
  db: Database,
  auth: Authenticate,
  id: string,
  cancel: boolean,
  clock?: () => Date,
) {
  if (!OrderRef.safeParse({ order_id: id }).success) throw new Problem(400, 'INVALID_ORDER')
  const result = await transaction(db, async (c) => {
    const p = await auth(c)
    const row = (
      await c.query('SELECT status,created_at FROM orders WHERE id=$1 AND user_id=$2 FOR UPDATE', [
        id,
        p.user,
      ])
    ).rows[0]
    if (!row) throw new Problem(404, 'ORDER_NOT_FOUND')
    const now = await databaseTime(c, clock)
    const start = (row.created_at as Date).getTime()
    let status = row.status as OrderStatus
    let index = stages.indexOf(status)
    const append = async (next: OrderStatus, at: Date, actor: string) => {
      index++
      await c.query(
        'INSERT INTO order_status_history(order_id,seq,status,actor,occurred_at) VALUES($1,$2,$3,$4,$5)',
        [id, index + 1, next, actor, at],
      )
      status = next
    }
    if (status !== 'CANCELLED') {
      for (let i = index + 1; i < stages.length; i++) {
        const offset = offsets[i],
          next = stages[i]
        if (!next || offset === undefined || start + offset > now.getTime()) break
        await append(next, new Date(start + offset), 'SYSTEM')
      }
      if (cancel && cancellable(status)) await append('CANCELLED', now, 'USER')
    }
    const offset = status === 'CANCELLED' ? undefined : offsets[index + 1]
    const due = offset === undefined ? null : new Date(start + offset)
    if (status !== row.status)
      await c.query('UPDATE orders SET status=$1,next_due_at=$2 WHERE id=$3 AND user_id=$4', [
        status,
        due,
        id,
        p.user,
      ])
    await auth(c)
    return {
      tracking: await readTracking(c, p.user, id),
      wait: due ? due.getTime() - now.getTime() : null,
    }
  })
  // A denied cancellation must still commit every overdue transition.
  if (cancel && result.tracking.status !== 'CANCELLED') throw new Problem(409, 'TOO_LATE')
  return result
}
export async function trackOrder(db: Database, auth: Authenticate, id: string, clock?: () => Date) {
  return (await reconcile(db, auth, id, false, clock)).tracking
}
export async function cancelOrder(
  db: Database,
  auth: Authenticate,
  id: string,
  clock?: () => Date,
) {
  return (await reconcile(db, auth, id, true, clock)).tracking
}
export async function* historySource(
  db: Database,
  auth: Authenticate,
  id: string,
  cursor: number,
  signal: AbortSignal,
  clock?: () => Date,
) {
  const deadline = performance.now() + 20000
  while (!signal.aborted && performance.now() < deadline) {
    const { tracking, wait } = await reconcile(db, auth, id, false, clock)
    if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor > tracking.history.length) cursor = 0
    for (const [i, e] of tracking.history.entries()) {
      if (i + 1 > cursor && !signal.aborted) {
        cursor = i + 1
        yield { order_id: id, seq: cursor, status: e.status, at: e.at }
      }
    }
    if (wait === null || wait >= deadline - performance.now() || signal.aborted) return
    // No lease survives the transaction. Only wake at a scheduled deadline.
    await new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer)
        signal.removeEventListener('abort', finish)
        resolve()
      }
      const timer = setTimeout(finish, wait)
      signal.addEventListener('abort', finish, { once: true })
    })
  }
}
