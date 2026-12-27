import type { Database, Connection } from '@twiggy/db/pool'
import { transaction } from '@twiggy/db/pool'
import type { RequestHandler } from 'express'
import { digest, opaque, Problem } from './credentials.ts'
export type Principal = {
  approval?: { turn: string; key: string }
  user: string
  id: string
  purpose: 'SESSION' | 'GENIE' | 'HOST' | 'EVAL'
}
export const unauthorized = () => new Problem(401, 'INVALID_CREDENTIALS')
export async function resolveGrant(
  c: Connection,
  raw: string,
  audience: 'WEB' | 'MCP',
  exclusive = false,
): Promise<Principal> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(raw)) throw unauthorized()
  const row = (
    await c.query(
      `SELECT g.id,g.user_id,g.purpose FROM grants g JOIN users u ON u.id=g.user_id
 WHERE g.digest=$1 AND g.audience=$2 AND g.revoked_at IS NULL AND g.expires_at>clock_timestamp()
 AND u.state='ACTIVE' AND (u.expires_at IS NULL OR u.expires_at>clock_timestamp())
 AND ((u.kind='EVAL' AND g.purpose='EVAL') OR (u.kind='WEB' AND
 (g.purpose='SESSION' OR (g.purpose IN ('GENIE','HOST') AND EXISTS
 (SELECT 1 FROM grants p WHERE p.id=g.parent_id AND p.user_id=g.user_id AND p.purpose='SESSION'
 AND p.revoked_at IS NULL AND p.expires_at>clock_timestamp())))))
 FOR SHARE OF u FOR ${exclusive ? 'UPDATE' : 'SHARE'} OF g`,
      [digest(raw), audience],
    )
  ).rows[0]
  if (!row) throw unauthorized()
  return {
    user: String(row.user_id),
    id: String(row.id),
    purpose: row.purpose as Principal['purpose'],
  }
}
export async function issue(
  c: Connection,
  user: string,
  purpose: Principal['purpose'],
  seconds: number,
  parent?: string,
) {
  const token = opaque()
  const row = (
    await c.query(
      `INSERT INTO grants(user_id,digest,audience,purpose,parent_id,expires_at)
 SELECT $1,$2,$3,$4,$5,least(clock_timestamp()+$6*interval '1 second',u.expires_at,p.expires_at)
 FROM users u LEFT JOIN grants p ON p.id=$5 AND p.user_id=u.id
 WHERE u.id=$1 AND u.state='ACTIVE' AND ($5::uuid IS NULL OR
 (p.purpose='SESSION' AND p.revoked_at IS NULL AND p.expires_at>clock_timestamp()))
 RETURNING expires_at`,
      [
        user,
        digest(token),
        purpose === 'SESSION' ? 'WEB' : 'MCP',
        purpose,
        parent ?? null,
        seconds,
      ],
    )
  ).rows[0]
  if (!row) throw unauthorized()
  return { token, expires_at: (row.expires_at as Date).toISOString() }
}
export async function internalGrant(db: Database, session: string) {
  return transaction(db, async (c) => {
    const subject = await resolveGrant(c, session, 'WEB')
    return issue(c, subject.user, 'GENIE', 300, subject.id)
  })
}
export function bearer(db: Database): RequestHandler {
  return async (req, res, next) => {
    const raw = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(req.headers.authorization ?? '')?.[1] ?? ''
    try {
      res.locals.principal = await transaction(db, (c) => resolveGrant(c, raw, 'MCP'))
      next()
    } catch (e) {
      res.set('WWW-Authenticate', 'Bearer')
      next(e)
    }
  }
}
export async function revoke(c: Connection, raw: string) {
  await c.query(
    "UPDATE grants SET revoked_at=clock_timestamp() WHERE revoked_at IS NULL AND (id IN (SELECT id FROM grants WHERE digest=$1 AND audience='WEB') OR parent_id IN (SELECT id FROM grants WHERE digest=$1 AND audience='WEB'))",
    [digest(raw)],
  )
}
