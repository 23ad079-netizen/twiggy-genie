import type { Request } from 'express'
import type { Database } from '@twiggy/db/pool'
import { transaction } from '@twiggy/db/pool'
import { Id } from '@twiggy/contracts'
import { Problem, csrf } from '../auth/credentials.ts'
import { resolveGrant } from '../auth/grants.ts'
import { type Authenticate, editCart } from '../commerce/cart.ts'
import { viewCart } from '../commerce/pricing.ts'

export function access(req: Request, raw: string, origin: string): Authenticate {
  return async (c) => {
    if (req.headers.authorization !== undefined) {
      const token = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(req.headers.authorization)?.[1] ?? ''
      const principal = await resolveGrant(c, token, 'MCP')
      if (principal.purpose !== 'GENIE' || req.headers.cookie) throw new Problem(403, 'SCOPE')
      return principal
    }
    const p = await resolveGrant(c, raw, 'WEB')
    if (
      req.method !== 'GET' &&
      (req.headers.origin !== origin || req.headers['x-csrf-token'] !== csrf(raw))
    )
      throw new Problem(403, 'CSRF')
    return p
  }
}
export async function read(db: Database, auth: Authenticate, clock?: () => Date) {
  return transaction(db, async (c) => viewCart(c, await auth(c), clock))
}
export function write(db: Database, auth: Authenticate, req: Request, clock?: () => Date) {
  const header = req.headers['idempotency-key']
  const input = req.body
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    JSON.stringify(input).includes('\\u0000')
  )
    throw new Problem(400, 'INVALID_EDIT')
  if (header !== undefined) {
    if (
      typeof header !== 'string' ||
      !Id.safeParse(header).success ||
      (Object.hasOwn(input, 'request_id') &&
        (typeof input.request_id !== 'string' ||
          input.request_id.toLowerCase() !== header.toLowerCase()))
    )
      throw new Problem(400, 'INVALID_KEY')
    return editCart(db, auth, { ...input, request_id: header }, clock)
  }
  return editCart(db, auth, input, clock)
}
