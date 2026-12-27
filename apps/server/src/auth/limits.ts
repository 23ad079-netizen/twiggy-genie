import { transaction, type Database } from '@twiggy/db/pool'
import { digest, Problem } from './credentials.ts'
export async function reserve(db: Database, op: string, ip: string, subject: string) {
  const cap = op === 'eval' ? 240 : op === 'signup' ? 12 : op === 'login' ? 10 : 30
  const keys = [
    ['ip', ip],
    ['subject', subject],
  ]
    .map(([kind, value]) => digest(JSON.stringify([op, kind, value])))
    .sort(Buffer.compare)
  await transaction(db, async (c) => {
    for (const key of keys)
      await c.query('SELECT pg_advisory_xact_lock($1::bigint)', [key.readBigInt64BE().toString()])
    for (const key of keys) {
      const n = (
        await c.query(
          'SELECT count(*)::int AS n FROM rate_events WHERE bucket_digest=$1 AND operation=$2 AND expires_at>clock_timestamp()',
          [key, op],
        )
      ).rows[0]?.n
      if (Number(n) >= cap) throw new Problem(429, 'RATE_LIMIT')
      await c.query(
        "INSERT INTO rate_events(bucket_digest,operation,reserved_at,units,expires_at) VALUES($1,$2,clock_timestamp(),1,clock_timestamp()+interval '60 seconds')",
        [key, op],
      )
    }
    await c.query(
      'DELETE FROM rate_events WHERE id IN (SELECT id FROM rate_events WHERE expires_at<=clock_timestamp() ORDER BY expires_at LIMIT 64 FOR UPDATE SKIP LOCKED)',
    )
  })
}
