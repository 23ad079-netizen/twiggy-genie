import { readMigrationFiles } from 'drizzle-orm/migrator'
import { fileURLToPath } from 'node:url'
import { type Database, transaction } from './pool.ts'
export const migrations = readMigrationFiles({
  migrationsFolder: fileURLToPath(
    new URL(import.meta.url.endsWith('.js') ? '../migrations' : './migrations', import.meta.url),
  ),
})
export function migrate(db: Database, steps = migrations) {
  return transaction(db, async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(7459001)')
    await c.query(
      'CREATE TABLE IF NOT EXISTS twiggy_migrations(version bigint PRIMARY KEY,digest text NOT NULL, applied_at timestamptz NOT NULL DEFAULT clock_timestamp())',
    )
    const { rows } = await c.query('SELECT version,digest FROM twiggy_migrations ORDER BY version')
    if (
      rows.some(
        (r, i) => Number(r.version) !== steps[i]?.folderMillis || r.digest !== steps[i]?.hash,
      )
    )
      throw Error('Migration history drift')
    for (const step of steps.slice(rows.length)) {
      for (const sql of step.sql) await c.query(sql)
      await c.query('INSERT INTO twiggy_migrations(version,digest) VALUES($1,$2)', [
        step.folderMillis,
        step.hash,
      ])
    }
    return steps.length - rows.length
  })
}
