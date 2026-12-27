import { createRequire } from 'node:module'
import { z } from 'zod'

// Narrow facade for pg's untyped JS API. Never accept a URL or inherited connection settings.
export interface Connection {
  query(sql: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>
  release(discard?: boolean): void
}
export interface Database {
  connect(): Promise<Connection>
  end(): Promise<void>
  totalCount: number
  idleCount: number
  waitingCount: number
  on(event: 'error', callback: () => void): void
}
const { Pool } = createRequire(import.meta.url)('pg') as { Pool: new (options: object) => Database }
const config = z.strictObject({
  host: z.literal('127.0.0.1'),
  port: z.literal(55439),
  user: z.literal('twiggy_test'),
  database: z
    .enum(['twiggy_dev', 'twiggy_test', 'postgres'])
    .or(z.string().regex(/^twiggy_(test|restore)_[a-f0-9]{16}$/)),
  password: z.string().regex(/^[0-9a-f]{64}$/),
})
export function openPool(input: unknown) {
  if (
    Object.keys(process.env).some(
      (k) => /^(PG|.*DATABASE_URL$|.*NEON.*URL$)/i.test(k) && process.env[k],
    )
  )
    throw Error('Conflicting database environment')
  const result = config.safeParse(input)
  if (!result.success) throw Error('Invalid local database target')
  const pool = new Pool({
    ...result.data,
    ssl: false,
    max: 2,
    min: 0,
    idleTimeoutMillis: 4000,
    connectionTimeoutMillis: 1500,
    query_timeout: 12000,
    application_name: 'twiggy_local',
  })
  pool.on('error', () => console.warn('Idle database connection lost'))
  return pool
}
export async function transaction<T>(db: Database, work: (c: Connection) => Promise<T>) {
  const c = await db.connect()
  let discard = false
  try {
    await c.query('BEGIN')
    await c.query(
      "SET LOCAL statement_timeout='9s';SET LOCAL lock_timeout='2s';SET LOCAL idle_in_transaction_session_timeout='10s';SET LOCAL search_path=public,pg_catalog",
    )
    const result = await work(c)
    await c.query('COMMIT')
    return result
  } catch (error) {
    try {
      await c.query('ROLLBACK')
    } catch {
      discard = true
    }
    throw error
  } finally {
    c.release(discard)
  }
}
export async function databaseTime(c: Connection, testClock?: () => Date) {
  if (testClock) {
    if (process.env.NODE_ENV !== 'test') throw Error('Test clock disabled')
    return testClock()
  }
  return (await c.query('SELECT clock_timestamp() AS instant')).rows[0]?.instant as Date
}
export async function lockRows(
  c: Connection,
  user: string,
  cart: string,
  restaurant: string,
  dishes: string[],
  confirmation?: string,
) {
  const lock = async (sql: string, args: unknown[], count = 1) => {
    if ((await c.query(`${sql} FOR UPDATE`, args)).rows.length !== count)
      throw Error('Missing or foreign lock target')
  }
  await lock('SELECT user_id FROM profiles WHERE user_id=$1', [user])
  await lock('SELECT id FROM carts WHERE user_id=$1 AND id=$2', [user, cart])
  await lock('SELECT id FROM restaurants WHERE id=$1', [restaurant])
  await lock(
    'SELECT id FROM dishes WHERE restaurant_id=$1 AND id=ANY($2::text[]) ORDER BY id',
    [restaurant, dishes],
    new Set(dishes).size,
  )
  if (confirmation)
    await lock('SELECT id FROM confirmations WHERE cart_id=$1 AND user_id=$2 AND id=$3', [
      cart,
      user,
      confirmation,
    ])
  return databaseTime(c)
}
