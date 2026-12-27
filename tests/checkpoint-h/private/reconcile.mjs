import fs from 'node:fs'
import pg from 'pg'
import { migrations } from '../../../packages/db/migrate.ts'
import { dbName, role, demand } from './policy.mjs'

function input(label) {
  const term = process.stdin
  demand(term.isTTY && term.setRawMode)
  console.log(label + ' (hidden, Enter to finish)')
  term.setRawMode(true)
  term.resume()
  return new Promise((ok, bad) => {
    let s = ''
    const read = (bytes) => {
      for (const c of bytes.toString()) {
        if (c === '\r' || c === '\n' || c === '\x03') {
          term.removeListener('data', read)
          term.setRawMode(false)
          term.pause()
          if (c === '\x03') bad(Error('stop'))
          else ok(s.trim())
          return
        }
        if (c === '\b' || c === '\x7f') s = s.slice(0, -1)
        else if (c >= ' ' && c <= '~') s += c
      }
    }
    term.on('data', read)
  })
}

let db
try {
  demand(
    process.version === 'v24.24.0' &&
      process.env.NODE_EXTRA_CA_CERTS &&
      fs.existsSync(process.env.NODE_EXTRA_CA_CERTS),
  )
  const direct = await input('Disposable direct endpoint hostname ONLY')
  demand(!direct.split('.')[0].endsWith('-pooler'))
  const url = new URL(await input('Disposable direct owner URL for ' + dbName))
  demand(
    ['postgresql:', 'postgres:'].includes(url.protocol) &&
      url.hostname === direct &&
      !url.hash &&
      (!url.port || url.port === '5432') &&
      url.username === 'h_b73162_owner' &&
      url.password &&
      url.pathname === '/' + dbName,
  )
  db = new pg.Client({
    host: direct,
    port: 5432,
    database: dbName,
    user: 'h_b73162_owner',
    password: decodeURIComponent(url.password),
    ssl: { rejectUnauthorized: true, servername: direct },
    enableChannelBinding: true,
    connectionTimeoutMillis: 4500,
    query_timeout: 10000,
  })
  await db.connect()
  await db.query('BEGIN READ ONLY')
  const id = (
    await db.query(
      "select current_database()=$1 db_ok, current_user='h_b73162_owner' and current_user=session_user owner_ok, current_setting('server_version_num')::int/10000 major, has_schema_privilege('public','public','CREATE') public_create from pg_database where datname=current_database()",
      [dbName],
    )
  ).rows[0]
  const tables = (
    await db.query("select tablename from pg_tables where schemaname='public' order by tablename")
  ).rows.map((r) => r.tablename)
  const hasRole =
    (await db.query('select 1 from pg_roles where rolname=$1', [role])).rowCount > 0
  let migCount = 0,
    migMatch = false
  if (tables.includes('twiggy_migrations')) {
    const rows = (await db.query('select version,digest from twiggy_migrations order by version'))
      .rows
    migCount = rows.length
    migMatch =
      rows.length === 6 &&
      rows.every((r, i) => +r.version === migrations[i].folderMillis && r.digest === migrations[i].hash)
  }
  const nonEmpty = []
  for (const name of tables) {
    if (name === 'twiggy_migrations') continue
    demand(/^[a-z_]+$/.test(name))
    const r = await db.query('select 1 from public.' + name + ' limit 1')
    if (r.rowCount > 0) nonEmpty.push(name)
  }
  await db.query('COMMIT')
  const hasHSlots = tables.includes('h_slots')
  const verdict =
    tables.length === 0 && !hasRole
      ? 'CLEAN'
      : tables.length === 20 &&
          !hasHSlots &&
          !hasRole &&
          migMatch &&
          nonEmpty.length === 0 &&
          id.db_ok &&
          id.owner_ok &&
          id.major === 18
        ? 'RESUME'
        : 'STOP'
  console.log(
    JSON.stringify({
      identity: id,
      tableCount: tables.length,
      hasHSlots,
      hasRuntimeRole: hasRole,
      migrations: { count: migCount, exactMatch: migMatch },
      nonEmptyAppTables: nonEmpty,
      verdict,
    }),
  )
} catch (e) {
  console.error('STOP reconcile', /^[A-Z0-9]{5}$/.test(e.code ?? '') ? e.code : 'check')
  process.exitCode = 1
} finally {
  if (db) await db.end().catch(() => {})
}
