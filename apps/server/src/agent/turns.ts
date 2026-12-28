import { randomUUID } from 'node:crypto'
import type { z } from 'zod'

import { transaction, type Database, type Connection } from '@twiggy/db/pool'
import { issue, resolveGrant, type Principal } from '../auth/grants.ts'
import { Problem, digest, csrf } from '../auth/credentials.ts'

export { ChatRequest as Chat } from '@twiggy/contracts'
import type { ChatRequest as Chat } from '@twiggy/contracts'
type Input = z.infer<typeof Chat>
export type Context = {
  session: string
  order?: string
  usual?: string
  policy?: number
  selectedCart?: string | null
  selectedProfile?: number
  choices?: string[]
  venues?: string[]
  swap?: string
  quantity?: number
  review?: boolean
}
export type Turn = {
  user: string
  profileRevision: number
  conversation: string
  turn: number
  id: string
  grant: string
  token: string
  key: string
  context: Context
  focus: string | null
  version: number | null
  pending: boolean
}
const stale = () => new Problem(409, 'STALE_TURN')
export async function fence(c: Connection, p: Principal) {
  const r = (
    await c.query(
      `SELECT t.turn_id,t.redacted_result,t.id FROM turns t JOIN conversations v ON v.id=t.conversation_id AND v.user_id=t.user_id
 WHERE t.user_id=$1 AND t.redacted_result->>'grant'=$2 AND t.state='CLAIMED' AND t.fence=v.turn AND t.lease_until>clock_timestamp() FOR UPDATE OF v,t`,
      [p.user, p.id],
    )
  ).rows[0]
  if (!r || p.purpose !== 'GENIE') throw stale()
  return r
}
export function guard(t: Turn) {
  return async (c: Connection) => {
    const p = await resolveGrant(c, t.token, 'MCP')
    if ((await fence(c, p)).turn_id !== t.id) throw stale()
    return p
  }
}
export async function claim(
  db: Database,
  session: string,
  header: string | undefined,
  input: Input,
  yes: boolean,
) {
  return transaction(db, async (c) => {
    const web = await resolveGrant(c, session, 'WEB')
    if (header !== csrf(session)) throw new Problem(403, 'CSRF')
    const user = web.user
    await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', ['chat/' + user])
    const hash = digest(JSON.stringify([web.id, input]))
    const prior = (
      await c.query(
        'SELECT *,lease_until>clock_timestamp() AS busy FROM turns WHERE user_id=$1 AND turn_id=$2 FOR UPDATE',
        [user, input.turn_id],
      )
    ).rows[0]
    if (prior) {
      if (!(prior.input_digest as Buffer).equals(hash)) throw new Problem(409, 'TURN_CONFLICT')
      if (prior.state === 'CLAIMED' && prior.busy) throw new Problem(409, 'TURN_BUSY')
      const receipt = (
        await c.query(
          "SELECT operation,order_id,outcome FROM requests WHERE user_id=$1 AND key=$2 AND operation IN ('PLACE_ORDER','CART_EDIT')",
          [user, prior.receipt_key],
        )
      ).rows[0]
      return {
        replay: {
          conversation_id: prior.conversation_id,
          revision: Number(prior.fence),
          state: prior.state,
          operation: receipt?.operation ?? null,
          outcome: receipt?.outcome ?? null,
          order_id: receipt?.order_id ?? null,
          summary: (prior.redacted_result as { summary?: string })?.summary ?? 'REFRESH_REQUIRED',
        },
      } as const
    }
    const conversation = input.conversation_id ?? randomUUID()
    if (!input.conversation_id)
      await c.query(
        "INSERT INTO conversations(id,user_id,state,turn,redacted_context) VALUES($1,$2,'IDLE',0,$3)",
        [conversation, user, { session: web.id }],
      )
    const row = (
      await c.query(
        'SELECT v.*, (SELECT revision FROM profiles WHERE user_id=$2) AS profile_rev FROM conversations v WHERE v.id=$1 AND v.user_id=$2 FOR UPDATE OF v',
        [conversation, user],
      )
    ).rows[0]
    if (!row) throw new Problem(404, 'UNKNOWN_CONVERSATION')
    const context = row.redacted_context as Context
    if (context.session !== web.id) throw stale()
    const rev = Number(row.turn)
    if (input.revision !== undefined && rev !== input.revision) throw stale()
    const active = (
      await c.query(
        "SELECT id,lease_until>clock_timestamp() AS busy FROM turns WHERE conversation_id=$1 AND state='CLAIMED' FOR UPDATE",
        [conversation],
      )
    ).rows[0]
    if (active?.busy) throw new Problem(409, 'TURN_BUSY')
    if (active) {
      const priorOrder = (
        await c.query(
          "SELECT order_id FROM requests WHERE user_id=$1 AND key=$2 AND operation='PLACE_ORDER' AND outcome='PLACED'",
          [user, String(active.id)],
        )
      ).rows[0]
      if (priorOrder?.order_id) context.order = String(priorOrder.order_id)
      await c.query("UPDATE turns SET state='FAILED' WHERE id=$1", [active.id])
    }
    const pending = !!(
      yes &&
      input.display_id &&
      row.state === 'PENDING' &&
      row.pending_confirmation &&
      !active
    )
    if (!pending && row.pending_confirmation)
      await c.query('DELETE FROM quote_envelopes WHERE user_id=$1 AND conversation_id=$2', [
        user,
        conversation,
      ])
    const turn = rev + 1
    await c.query(
      'UPDATE conversations SET turn=$2,state=$3,pending_confirmation=CASE WHEN $4 THEN pending_confirmation ELSE NULL END WHERE id=$1',
      [conversation, turn, pending ? 'PENDING' : 'WORKING', pending],
    )
    const { token } = await issue(c, user, 'GENIE', 40, web.id)
    const grant = (await resolveGrant(c, token, 'MCP')).id
    const key = randomUUID()
    await c.query(
      `INSERT INTO turns(id,user_id,conversation_id,turn_id,input_digest,expected_revision,state,lease_until,fence,receipt_key,redacted_result)
 VALUES($1,$2,$3,$4,$5,$6,'CLAIMED',clock_timestamp()+interval '28 seconds',$7,$8,$9)`,
      [key, user, conversation, input.turn_id, hash, rev, turn, key, { grant, pending }],
    )
    return {
      turn: {
        user,
        conversation,
        turn,
        id: input.turn_id,
        grant,
        token,
        key,
        context,
        profileRevision: Number(row.profile_rev),
        focus: row.focus_dish as string | null,
        version: row.last_cart_version === null ? null : Number(row.last_cart_version),
        pending,
      } satisfies Turn,
    } as const
  })
}
export async function prepareSeal(db: Database, t: Turn) {
  await transaction(db, async (c) => {
    await guard(t)(c)
    await c.query(
      "UPDATE conversations SET state='PENDING',pending_confirmation=NULL WHERE id=$1",
      [t.conversation],
    )
  })
}
export async function finish(db: Database, t: Turn, summary: string, failed = false) {
  await transaction(db, async (c) => {
    await guard(t)(c)
    const pending = !failed && summary === 'QUOTE'
    if (!pending)
      await c.query('DELETE FROM quote_envelopes WHERE user_id=$1 AND conversation_id=$2', [
        t.user,
        t.conversation,
      ])
    await c.query(
      'UPDATE conversations SET state=$2,redacted_context=$3,focus_dish=$4,last_cart_version=$5,pending_confirmation=CASE WHEN $6 THEN pending_confirmation ELSE NULL END WHERE id=$1',
      [t.conversation, pending ? 'PENDING' : 'IDLE', t.context, t.focus, t.version, pending],
    )
    await c.query('UPDATE turns SET state=$2, redacted_result=$3 WHERE id=$1', [
      t.key,
      failed ? 'FAILED' : 'DONE',
      { summary, order: t.context.order },
    ])
    await c.query('UPDATE grants SET revoked_at=clock_timestamp() WHERE id=$1', [t.grant])
  })
}
