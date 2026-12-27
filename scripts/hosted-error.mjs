import { NeonConfigurationError } from '../packages/db/neon.mjs'
// Do not serialize Drizzle errors, query text, parameter values, server detail or stacks.
const reasons = new Map(Object.entries({
  '23514': 'check violation', '23505': 'unique violation', '23503': 'foreign key violation',
  '23502': 'null violation', '42501': 'insufficient privilege', '55P03': 'lock unavailable',
  '57014': 'statement cancelled', '25P03': 'idle transaction expired',
  '25P04': 'transaction expired', '40P01': 'deadlock', '22001': 'value too long',
  '22003': 'numeric range', '42P01': 'missing table', '42703': 'missing column',
}))
export function safeFailure(error, phase, operation) {
  const result = { phase, operation, reason: 'unclassified failure' }
  if (error instanceof NeonConfigurationError) return {...result, reason:error.message}
  for (let i = 0; error && i < 6; i++, error = error.cause) {
    if (['ENOTFOUND','EAI_AGAIN'].includes(error.code)) result.reason = 'hostname resolution failed'
    if (error.code === 'ERR_TLS_CERT_ALTNAME_INVALID') result.reason = 'TLS certificate hostname mismatch'
    if (['CERT_HAS_EXPIRED','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','SELF_SIGNED_CERT_IN_CHAIN'].includes(error.code))
      result.reason = 'TLS certificate verification failed: ' + error.code
    if (error.message === 'Connection terminated due to connection timeout') result.reason = 'connection timed out'
    if (error.code === 'ERR_ASSERTION') result.reason = 'verification mismatch'
    if (error.message === 'Query read timeout') result.reason = 'client query timeout'
    if (['ETIMEDOUT','ECONNRESET','EPIPE'].includes(error.code)) result.reason = 'connection interrupted'
    if (typeof error.code !== 'string' || !/^[0-9A-Z]{5}$/.test(error.code) || !error.severity) continue
    result.sqlstate = error.code
    result.reason = error.code === '28P01' ? 'database authentication rejected' : reasons.get(error.code) ?? 'database error'
    if (['restaurants','dishes','seed_runs','twiggy_migrations'].includes(error.table)) {
      result.table = error.table
      if (['pkey','restaurant_id_fkey','allergens_check','source_digest_key','source_digest_check',
        'price_check','rating_check','spice_level_check','prep_minutes_check','id_check','check']
        .some(s => error.constraint === error.table + '_' + s)) result.constraint = error.constraint
    }
    break
  }
  return result
}
