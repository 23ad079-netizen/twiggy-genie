import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { randomBytes } from 'node:crypto'
import pg from 'pg'
import { prepare, checkPool } from './initialize.mjs'
import { project, dbName, role, demand, database, sha } from './policy.mjs'
const random = () => randomBytes(32).toString('hex')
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
const read = (f) => fs.readFileSync(f, 'utf8')
let step = 'preflight',
  db
const run = (args, value) => {
  const r = spawnSync(process.execPath, args, {
    input: value ?? '',
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe'],
    timeout: 45000,
  })
  demand(r.status === 0)
}
try {
  demand(
    process.version === 'v24.24.0' &&
      process.env.NODE_EXTRA_CA_CERTS &&
      fs.existsSync(process.env.NODE_EXTRA_CA_CERTS),
  )
  demand(
    !Object.keys(process.env).some(
      (k) => /^(PG|NEON|GROQ|VERCEL|DATABASE_URL|TWIGGY|QUOTE_KEY)/i.test(k) && process.env[k],
    ),
  )
  const cwd = resolve('.twiggy', project)
  const link = JSON.parse(read(cwd + '/.vercel/project.json'))
  const prior = JSON.parse(read('.twiggy/twiggy-review-ZmI5Y2/.vercel/project.json'))
  demand(
    link.projectName === project &&
      link.projectId !== prior.projectId &&
      link.orgId === prior.orgId,
  )
  const direct = await input('Disposable direct endpoint hostname ONLY')
  const host = direct.replace('.', '-pooler.')
  const pass = random(),
    sign = random()
  const settings = database(host, pass, sha(host))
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
  const bypass = await input('New isolated project automation bypass only')
  demand(/^[a-zA-Z0-9_-]{20,}$/.test(bypass))
  step = 'mode'
  const mode = process.argv[2] ?? 'clean'
  demand(process.argv.length <= 3 && ['clean', 'resume'].includes(mode))
  step = 'binding'
  run(['tests/checkpoint-h/private/build.mjs', 'bind', sha(host)])
  step = 'fixture connect'
  db = new pg.Client({
    ...settings,
    host: direct,
    ssl: { rejectUnauthorized: true, servername: direct },
    user: 'h_b73162_owner',
    password: decodeURIComponent(url.password),
  })
  await db.connect()
  await prepare(
    db,
    pass,
    (s) => {
      step = s
    },
    mode,
  )
  step = 'pooled identity'
  await checkPool(new pg.Pool(settings))
  await db.end()
  db = null
  for (const [name, value] of Object.entries({
    H_HOST: host,
    H_SIGN: sign,
    H_HOP: random(),
    H_QUOTE: random(),
    H_PASSWORD: pass,
  })) {
    step = 'preview ' + name
    run(
      [
        'probes/phase-1/node_modules/vercel/dist/vc.js',
        'env',
        'add',
        name,
        '--environment',
        'preview',
        '--sensitive',
        '--yes',
        '--scope',
        '23ad079',
        '--cwd',
        cwd,
      ],
      value,
    )
  }
  console.log('PASS disposable schema, pooled role and five preview secrets. HOLD. Leave open.')
  step = 'operator hold'
  const hostname = await input(
    'Wait for deployment verification before entering the exact verified generated host',
  )
  demand(new RegExp('^' + project + '-[a-z0-9]+-[a-z0-9-]+\\.vercel\\.app$').test(hostname))
  demand(read('.twiggy/h-b73162.release').trim()===sha(link.projectId+'|'+hostname))
  run(['tests/checkpoint-h/private/build.mjs','check'])
  demand((await input('Type RUN-ISOLATED only after explicit operator release')) === 'RUN-ISOLATED')
  step = 'independent reconciliation'
  db = new pg.Client({
    ...settings,
    host: direct,
    ssl: { rejectUnauthorized: true, servername: direct },
    user: 'h_b73162_owner',
    password: decodeURIComponent(url.password),
  })
  await db.connect()
  demand((await db.query("select current_database()=$1 and current_user=session_user and current_user='h_b73162_owner' and exists(select from pg_database where datname=current_database() and datdba=current_user::regrole) as safe",[dbName])).rows[0].safe)
  step = 'isolated verification'
  await (await import('./driver.mjs')).execute({
    db,
    origin: 'https://' + hostname,
    sign,
    bypass,
    input,
  })
} catch (e) {
  console.error('STOP', step, /^[A-Z0-9]{5}$/.test(e.code ?? '') ? e.code : 'check', 'Do not rerun')
  process.exitCode = 1
} finally {
  if (db) await db.end().catch(() => {})
}
