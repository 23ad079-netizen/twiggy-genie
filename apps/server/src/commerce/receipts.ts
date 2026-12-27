import type { Connection } from '@twiggy/db/pool'
import type { Edit } from '@twiggy/contracts'
import { digest, Problem } from '../auth/credentials.ts'
import { normalize } from './policy.ts'

export type Target = {
  cart: string
  before: number
  merged: number
  profile: number
  policyBefore: number
  policyAfter: number
}
type Context = Pick<Target, 'profile' | 'policyBefore' | 'policyAfter'>
export function fingerprint(edit: Edit) {
  const { request_id: _key, limits, ...args } = edit
  const action = edit.action ?? 'add'
  const payload = {
    ...args,
    action,
    ...(action === 'add' || action === 'replace_cart'
      ? { quantity: 'quantity' in edit ? (edit.quantity ?? 1) : 1 }
      : {}),
    limits: normalize(limits ?? {}),
  }
  return digest(
    JSON.stringify(payload, (_key, v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
        : v,
    ),
  )
}
export async function receipt(c: Connection, user: string, edit: Edit) {
  if (!edit.request_id) return
  const key = edit.request_id.toLowerCase()
  await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`${user}/cart/${key}`])
  const r = (
    await c.query(
      "SELECT * FROM requests WHERE user_id=$1 AND operation='CART_EDIT' AND key=$2 FOR UPDATE",
      [user, key],
    )
  ).rows[0]
  if (!r) return
  if (!fingerprint(edit).equals(r.payload_digest as Buffer))
    throw new Problem(409, 'IDEMPOTENCY_CONFLICT')
  const denial = /^REJECTED:(409|422):([A-Z_]+)$/.exec(String(r.outcome))
  if (denial) throw new Problem(Number(denial[1]), denial[2] ?? 'REJECTED')
  if (r.outcome !== 'PENDING' && r.outcome !== 'DONE') throw new Problem(409, 'RECEIPT_CONFLICT')
  const context = r.edit_context as Context
  const target: Target = {
    cart: String(r.cart_id),
    before: Number(r.before_version),
    merged: Number(r.merged_version),
    ...context,
  }
  return { target, done: r.outcome === 'DONE', applied: Number(r.result_version) }
}
export async function reserveEdit(c: Connection, user: string, edit: Edit, target: Target) {
  if (!edit.request_id) return
  const { cart, before, merged, ...context } = target
  await c.query(
    `INSERT INTO requests(user_id,operation,key,payload_digest,outcome,cart_id,before_version,merged_version,edit_context)
 VALUES($1,'CART_EDIT',$2,$3,'PENDING',$4,$5,$6,$7)`,
    [user, edit.request_id.toLowerCase(), fingerprint(edit), cart, before, merged, context],
  )
}
export async function complete(c: Connection, user: string, edit: Edit, version: number) {
  if (!edit.request_id) return
  const rows = (
    await c.query(
      "UPDATE requests SET outcome='DONE', result_version=$3 WHERE user_id=$1 AND key=$2 AND operation='CART_EDIT' AND outcome='PENDING' RETURNING id",
      [user, edit.request_id.toLowerCase(), version],
    )
  ).rows
  if (rows.length !== 1) throw new Problem(409, 'RECEIPT_CONFLICT')
}
export async function rejected(c: Connection, user: string, key: string, problem: Problem) {
  const rows = (
    await c.query(
      "UPDATE requests SET outcome=$3 WHERE user_id=$1 AND key=$2 AND operation='CART_EDIT' AND outcome='PENDING' RETURNING id",
      [user, key.toLowerCase(), `REJECTED:${problem.status}:${problem.message}`],
    )
  ).rows
  if (rows.length !== 1) throw new Problem(409, 'RECEIPT_CONFLICT')
}
