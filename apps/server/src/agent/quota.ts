import { transaction, type Database } from '@twiggy/db/pool'
import { digest, Problem } from '../auth/credentials.ts'
export async function reserveInference(
  db: Database,
  provider: string,
  model: string,
  units: number,
  backoff = 0,
) {
  if (!Number.isSafeInteger(units) || units < 1 || units > 6000)
    throw new Problem(429, 'MODEL_LIMIT')
  return transaction(db, async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', ['model/' + provider])
    const now = (await c.query('SELECT clock_timestamp() AS t')).rows[0]?.t as Date
    const bucket = digest('model/' + provider)
    if (backoff) {
      await c.query(
        "INSERT INTO rate_events(bucket_digest,operation,reserved_at,units,expires_at) VALUES($1,'cooldown',$2,1,$3)",
        [bucket, now, new Date(+now + backoff * 1000)],
      )
      return
    }
    const rows = (
      await c.query(
        'SELECT operation,reserved_at,units FROM rate_events WHERE bucket_digest=$1 AND expires_at>$2',
        [bucket, now],
      )
    ).rows
    if (rows.some((r) => r.operation === 'cooldown')) throw new Problem(429, 'MODEL_LIMIT')
    for (const [kind, secs, requests, tokens] of [
      ['minute', 60, 8, 6400],
      ['day', 86400, 80, 160000],
    ] as const) {
      const active = rows.filter((r) => +now - Number(r.reserved_at) < secs * 1000)
      if (active.length >= requests || active.reduce((n, r) => n + Number(r.units), units) > tokens)
        throw new Problem(429, 'MODEL_LIMIT')
      const start = new Date(Math.floor(+now / (secs * 1000)) * secs * 1000)
      await c.query(
        `INSERT INTO inference_windows(provider,model,window_start,interval_kind,reserved_requests,reserved_tokens)
VALUES($1,$2,$3,$4,1,$5) ON CONFLICT(provider,model,window_start,interval_kind) DO UPDATE SET reserved_requests=inference_windows.reserved_requests+1,reserved_tokens=inference_windows.reserved_tokens+EXCLUDED.reserved_tokens`,
        [provider, model, start, kind, units],
      )
    }
    await c.query(
      "INSERT INTO rate_events(bucket_digest,operation,reserved_at,units,expires_at) VALUES($1,'model',$2,$3,$4)",
      [bucket, now, units, new Date(+now + 86400000)],
    )
  })
}
