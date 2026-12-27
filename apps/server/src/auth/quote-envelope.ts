import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto'
import { transaction, databaseTime, type Database } from '@twiggy/db/pool'
import { Id } from '@twiggy/contracts'
import { Problem, digest } from './credentials.ts'
import type { Authenticate } from '../commerce/cart.ts'

type Settings = Record<string, string | undefined>
type Scope = { conversation: string; turn: number; sealedTurn?: number }
type Operation = { secret: string } | { display: string }
const invalid = () => new Problem(409, 'REPREVIEW_REQUIRED')

// Server-only. Neither the grant nor the display identifier is an approval event.
async function envelope(
  db: Database,
  auth: Authenticate,
  scope: Scope,
  op: Operation,
  env: Settings,
  clock?: () => Date,
) {
  const { conversation, turn } = scope
  const display = 'secret' in op ? randomUUID() : op.display
  if (
    !Id.safeParse(conversation).success ||
    !Id.safeParse(display).success ||
    !Number.isSafeInteger(turn)
  )
    throw invalid()
  const result = await transaction(db, async (c) => {
    const p = await auth(c)
    if (p.purpose !== 'GENIE') throw new Problem(403, 'SCOPE')
    const owner = p.user
    const session = (
      await c.query(
        "SELECT pending_confirmation FROM conversations WHERE id=$1 AND user_id=$2 AND turn=$3 AND state='PENDING' FOR UPDATE",
        [conversation, owner, turn],
      )
    ).rows[0]
    if (!session) throw invalid()
    const row = (
      await c.query(
        `SELECT id,digest,expires_at FROM confirmations WHERE user_id=$1 AND state='LIVE' AND ${'secret' in op ? 'digest' : 'id'}=$2 FOR UPDATE`,
        [owner, 'secret' in op ? digest(op.secret) : session.pending_confirmation],
      )
    ).rows[0]
    if (!row) throw invalid()
    // Only prune this owner's expired ciphertext. No periodic task.
    await c.query(
      `DELETE FROM quote_envelopes WHERE confirmation_id IN
 (SELECT confirmation_id FROM quote_envelopes WHERE user_id=$1 AND expires_at<=$2
 ORDER BY expires_at LIMIT 8 FOR UPDATE SKIP LOCKED)`,
      [owner, await databaseTime(c, clock)],
    )
    await auth(c)
    const expiry = row.expires_at as Date
    const now = await databaseTime(c, clock)
    const reject = async (state = 'VOID') => {
      await c.query('UPDATE confirmations SET state=$1 WHERE id=$2 AND user_id=$3', [
        state,
        row.id,
        owner,
      ])
      return null
    }
    if (expiry <= now) return reject('EXPIRED')
    const version = env.QUOTE_KEY_VERSION
    const key = Buffer.from(env.QUOTE_KEY ?? '', 'base64')
    if (
      !version ||
      !/^[A-Za-z0-9_-]{1,32}$/.test(version) ||
      key.length !== 32 ||
      key.toString('base64') !== env.QUOTE_KEY
    )
      return reject()
    const aad = Buffer.from(
      JSON.stringify([
        'quote-v1',
        version,
        owner,
        conversation,
        scope.sealedTurn ?? turn,
        display,
        row.id,
        expiry.toISOString(),
      ]),
    )
    if ('secret' in op) {
      const nonce = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', key, nonce)
      cipher.setAAD(aad)
      const data = Buffer.concat([
        cipher.update(op.secret, 'utf8'),
        cipher.final(),
        cipher.getAuthTag(),
      ])
      const inserted = await c.query(
        `INSERT INTO quote_envelopes(confirmation_id,user_id,conversation_id,display_id,ciphertext,nonce,key_version,expires_at,created_at,updated_at)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$9) ON CONFLICT DO NOTHING RETURNING confirmation_id`,
        [row.id, owner, conversation, display, data, nonce, version, expiry, now],
      )
      if (inserted.rows.length !== 1) return reject()
      await c.query('UPDATE conversations SET pending_confirmation=$1 WHERE id=$2 AND user_id=$3', [
        row.id,
        conversation,
        owner,
      ])
      return display
    }
    const saved = (
      await c.query(
        'SELECT * FROM quote_envelopes WHERE confirmation_id=$1 AND user_id=$2 AND conversation_id=$3 FOR UPDATE',
        [row.id, owner, conversation],
      )
    ).rows[0]
    if (!saved) return reject()
    if (saved.display_id !== display) throw invalid()
    if (saved.key_version !== version || (saved.expires_at as Date).getTime() !== expiry.getTime())
      return reject()
    try {
      const data = saved.ciphertext as Buffer
      const decipher = createDecipheriv('aes-256-gcm', key, saved.nonce as Buffer, {
        authTagLength: 16,
      })
      decipher.setAAD(aad)
      decipher.setAuthTag(data.subarray(-16))
      const value = Buffer.concat([
        decipher.update(data.subarray(0, -16)),
        decipher.final(),
      ]).toString('utf8')
      if (!digest(value).equals(row.digest as Buffer)) return reject()
      return value
    } catch {
      return reject()
    }
  })
  if (!result) throw invalid()
  return result
}
export function sealQuote(
  db: Database,
  auth: Authenticate,
  scope: Scope,
  secret: string,
  env: Settings = process.env,
  clock?: () => Date,
) {
  return envelope(db, auth, scope, { secret }, env, clock)
}
export function recoverQuote(
  db: Database,
  auth: Authenticate,
  scope: Scope,
  display: string,
  env: Settings = process.env,
  clock?: () => Date,
) {
  return envelope(db, auth, scope, { display }, env, clock)
}
