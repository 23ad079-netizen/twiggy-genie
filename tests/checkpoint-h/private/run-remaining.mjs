import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import pg from 'pg'
import { demand, route, stamp, schedule, dbName, project, sha, database } from './policy.mjs'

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

function recoverSign() {
  const dpapiFile = resolve('.twiggy', 'h-b73162.sign.dpapi')
  demand(fs.existsSync(dpapiFile))
  const cipher = fs.readFileSync(dpapiFile, 'utf8').trim()
  demand(cipher.length > 0)
  const dec = spawnSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-Command',
      '$s=[Console]::In.ReadToEnd().Trim() | ConvertTo-SecureString; $b=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }',
    ],
    {
      input: cipher,
      windowsHide: true,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 15000,
    },
  )
  demand(dec.status === 0)
  const sign = dec.stdout.trim()
  demand(/^[a-f0-9]{64}$/.test(sign))
  return sign
}

const hostname = process.argv[2]
const mode = process.argv[3] ?? 'run'
demand(['check', 'run'].includes(mode))

if (mode === 'check') {
  const order = [31, 32, ...Array.from({ length: 28 }, (_, k) => k + 3)]
  let total = 0
  for (const i of order) total += 1 + (schedule[i][3] ?? 0)
  demand(total === 49 && order.length === 30)
  recoverSign()
  console.log(JSON.stringify({ check: 'PASS', slots: order.length, units: total, dpapiSign: true }))
  process.exit(0)
}

let db,
  step = 'preflight'
try {
  demand(
    process.version === 'v24.24.0' &&
      process.env.NODE_EXTRA_CA_CERTS &&
      fs.existsSync(process.env.NODE_EXTRA_CA_CERTS),
  )
  demand(new RegExp('^' + project + '-[a-z0-9]+-[a-z0-9-]+\\.vercel\\.app$').test(hostname ?? ''))
  const sign = recoverSign()
  const direct = await input('Disposable direct endpoint hostname ONLY')
  demand(!direct.split('.')[0].endsWith('-pooler'))
  const pooled = direct.replace('.', '-pooler.')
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
  const bypass = await input('Isolated project automation bypass only')
  demand(/^[a-zA-Z0-9_-]{20,}$/.test(bypass))

  const pin = JSON.parse(
    fs.readFileSync(resolve('.twiggy', project, 'h/private/binding.mjs'), 'utf8').slice(
      'export const pin='.length,
    ),
  )
  demand(pin.host === sha(pooled) && pin.until > Date.now())

  db = new pg.Client({
    ...database(pooled, '0'.repeat(64), pin.host),
    host: direct,
    ssl: { rejectUnauthorized: true, servername: direct },
    user: 'h_b73162_owner',
    password: decodeURIComponent(url.password),
  })
  await db.connect()

  const sql = async (q, v) => (await db.query(q, v)).rows
  const scalar = async (q, v) => Object.values((await sql(q, v))[0])[0]

  step = 'baseline'
  demand(
    await scalar(
      "select current_database()=$1 and current_user=session_user and current_user='h_b73162_owner' and not exists(select from users) and not exists(select from orders) and not exists(select from approval_events) and not exists(select from rate_events)",
      [dbName],
    ),
  )
  const prior = (await sql('select slot,hop from h_slots order by slot,hop')).map(
    (r) => `${r.slot}:${r.hop}`,
  )
  console.log('prior h_slots', prior)
  demand(prior.length === 3 && prior.join(',') === '0:0,1:0,2:0')

  const origin = 'https://' + hostname
  const slots = new Set(),
    boots = [],
    snap = new Map()
  let order,
    conversation,
    spent = 0

  async function verifySlots(expectedCount) {
    const n = await scalar('select count(*)::int from h_slots')
    console.log('budget', spent, 'slots_total', n)
    demand(n === 3 + spent && spent <= 49)
  }

  async function send(i, user = {}, data, signal) {
    demand(!slots.has(i))
    const [target, method, path, n = 0] = route(i, 0, order)
    slots.add(i)
    spent += 1 + n
    demand(spent <= 49)
    const body = data === undefined ? '' : JSON.stringify(data)
    const headers = { origin, ...user, 'x-vercel-protection-bypass': bypass, 'x-h-path': path }
    if (body) headers['content-type'] = 'application/json'
    headers['x-h-ticket'] = stamp(sign, origin, i, 0, method, path, headers, body)
    const start = performance.now()
    const r = await fetch(origin + '/api/' + target, {
      method,
      headers,
      body: body || undefined,
      signal: signal ?? AbortSignal.timeout(28500),
      redirect: 'error',
    })
    const boot = r.headers.get('x-h-boot')
    console.log('slot', i, 'HTTP', r.status, 'ms', Math.round(performance.now() - start))
    demand(/^[a-f0-9-]{36}$/.test(boot ?? ''))
    if (!boots.includes(boot)) boots.push(boot)
    snap.set(i, boot)
    console.log('boot', boots.indexOf(boot), 'seq', r.headers.get('x-h-sequence'))
    if (i === 8) demand(r.headers.get('x-h-sequence') === '1' && snap.get(7) !== boot)
    return r
  }

  async function totals(n) {
    const q = await sql(
      "select (select count(*)::int from orders) purchases,(select count(*)::int from approval_events) approvals,(select count(*)::int from requests where operation='PLACE_ORDER' and outcome='PLACED') receipts,(select count(*)::int from orders)-(select count(distinct cart_id)::int from orders) duplicates",
    )
    console.log('independent', q[0])
    demand(!q[0].duplicates && q[0].purchases === n && q[0].approvals === n && q[0].receipts === n)
  }

  const signup = async (i) => {
    const r = await send(
      i,
      {},
      {
        email: randomUUID() + '@example.org',
        password: randomUUID(),
        profile: {
          city: 'Bengaluru',
          diet: 'veg',
          allergens: [],
          budget: 3000,
          lat: 13.04221,
          lng: 77.61355,
          address: 'Synthetic',
        },
      },
    )
    if (r.status !== 201) {
      const err = await r.json().catch(() => ({}))
      console.log(
        'signup failed code',
        /^[A-Z0-9_]{1,32}$/.test(err?.error?.code ?? '') ? err.error.code : 'UNKNOWN',
      )
      demand(false)
    }
    const cookie = r.headers
      .getSetCookie()
      .find((c) => c.startsWith('__Host-twiggy='))
      ?.split(';')[0]
    const csrf = r.headers.get('x-csrf-token')
    demand(cookie && csrf)
    return { cookie, 'x-csrf-token': csrf }
  }

  step = 'step-2 signups'
  const x = await signup(31),
    y = await signup(32)
  demand(x.cookie !== y.cookie)
  const token = (await (await send(3, y, {})).json()).token
  demand(token)
  const mcp = {
    authorization: 'Bearer ' + token,
    accept: 'text/event-stream, application/json',
    'mcp-protocol-version': '2025-11-25',
  }
  const cart = await (
    await send(4, x, {
      action: 'add',
      cart_version: 0,
      dish_id: 'D0001',
      quantity: 1,
      request_id: randomUUID(),
    })
  ).json()
  demand(cart.total === 343 && !cart.blockers.length && cart.fee === 0)
  await verifySlots(4)

  const turn = (message, display_id) => ({
    message,
    display_id,
    turn_id: randomUUID(),
    conversation_id: conversation,
  })

  async function chat(i, data) {
    const t = performance.now(),
      r = await send(i, x, data)
    demand(r.status === 200)
    let text = ''
    for await (const chunk of r.body) {
      if (!text) console.log('first body ms', Math.round(performance.now() - t))
      text += Buffer.from(chunk).toString()
    }
    const events = text
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    demand(events.at(-1).type === 'done')
    conversation ??= events[0].conversation_id
    await verifySlots(i)
    return Object.fromEntries(events.map((e) => [e.type, e]))
  }

  async function review(i) {
    const q = (await chat(i, turn('review'))).quote.quote
    demand(q.cart.total === 343 && q.cart.fee === 0 && !q.requires_extra && q.display_id)
    console.log('Fixture Dosa x1, INR 343, fee 0, total 343, budget 3000. Synthetic only.')
    return q.display_id
  }

  step = 'step-3 review-and-order'
  const lost = await review(5)
  demand(
    (
      await sql(
        'delete from quote_envelopes where display_id=$1 and current_database()=$2 returning 1',
        [lost, dbName],
      )
    ).length === 1,
  )
  demand((await chat(6, turn('confirm', lost))).error.code === 'REPREVIEW_REQUIRED')
  await totals(0)
  const fresh = await review(7)
  demand(fresh !== lost)
  demand(
    (await input('Within five minutes type APPROVE-343 for exactly this isolated order')) ===
      'APPROVE-343',
  )
  const exact = turn('confirm', fresh)
  async function relay() {
    const reply = await chat(8, exact)
    order = reply.receipt.order.order_id
    demand(order)
    throw Error('withheld')
  }
  try {
    await relay()
    demand(false)
  } catch (e) {
    demand(e.message === 'withheld' && order)
  }

  step = 'step-4 replay-and-isolation'
  await totals(1)
  demand(await scalar('select count(*)=1 from orders where id=$1 and total=34300', [order]))
  demand((await (await send(9, x)).json()).order_id === order)
  demand((await chat(10, exact)).recovery.order_id === order)
  demand((await send(11, x, { ...exact, message: 'show cart' })).status === 409)
  demand((await send(12, y)).status === 404)
  await totals(1)
  await verifySlots(12)

  step = 'step-5 sse-and-race'
  const stream = await send(13, x)
  const reader = stream.body.getReader()
  demand(/^id: 1\n/.test(new TextDecoder().decode((await reader.read()).value)))
  const idle = async () =>
    demand(
      await scalar(
        "select count(*)=0 from pg_stat_activity where datname=current_database() and usename='h_runtime_b73162' and state like 'idle in transaction%'",
      ),
    )
  await idle()
  await reader.cancel()
  const due = await scalar(
    'select extract(epoch from next_due_at-clock_timestamp())*1000 from orders',
  )
  demand(+due > 0)
  await wait(+due + 30)
  const reads = await Promise.all([14, 15].map(async (i) => (await send(i, x)).json()))
  demand(
    reads.every((r) => r.status === 'ACCEPTED' && r.history.length === 2) &&
      snap.get(14) !== snap.get(15),
  )
  const events = await (await send(16, { ...x, 'last-event-id': '1' })).text()
  demand(snap.get(13) !== snap.get(16) && events.match(/^id: \d+/gm)?.join() === 'id: 2')
  demand(
    await scalar(
      "select string_agg(seq::text||status,',' order by seq)='1PLACED,2ACCEPTED' from order_status_history",
    ),
  )
  await verifySlots(16)

  step = 'step-6 disconnect-deadline-drop'
  const call = {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: 'view_cart', arguments: {} },
  }
  const controller = new AbortController()
  const aborted = send(17, mcp, call, controller.signal).then(
    async (r) => {
      await r.text()
      return false
    },
    (e) => e.name === 'AbortError',
  )
  for (
    let i = 0;
    i < 30 && !(await scalar('select exists(select from h_slots where slot=17)'));
    i++
  )
    await wait(150)
  demand(await scalar('select exists(select from h_slots where slot=17)'))
  await wait(800)
  controller.abort()
  demand(await aborted)
  await wait(1500)
  const begin = performance.now()
  const deadline = await send(18, mcp, call)
  await deadline.text().catch(() => {})
  console.log('deadline elapsed', Math.round(performance.now() - begin))
  demand(performance.now() - begin >= 19950)
  demand((await send(19, x)).status === 503 && (await send(20, x)).status === 200)
  await verifySlots(20)

  step = 'step-7 quota-and-faults'
  const { digest } = await import('../../../apps/server/dist/auth/credentials.js')
  await sql(
    "insert into rate_events(bucket_digest,operation,reserved_at,units,expires_at) select $1,'model',now(),1,now()+interval '1 day' from generate_series(1,7)",
    [digest('model/rpm')],
  )
  await sql('BEGIN')
  let pending,
    queued = false
  try {
    await sql("select pg_advisory_xact_lock(hashtextextended('model/rpm',0))")
    pending = Promise.all([21, 22].map(async (i) => (await send(i, {}, {})).json()))
    for (let n = 0; n < 20; n++) {
      queued = await scalar(
        "select count(*)=2 from pg_locks where locktype='advisory' and not granted and database=(select oid from pg_database where datname=current_database())",
      )
      if (queued) break
      await wait(50)
    }
  } finally {
    await sql('ROLLBACK')
  }
  const wins = await pending
  demand(queued && wins[0] + wins[1] === 1 && snap.get(21) !== snap.get(22))
  for (const i of [23, 24, 25]) {
    const r = await (await send(i, {}, {})).json()
    demand(r.calls === 1 && r.status === ['timeout', 404, 429][i - 23])
  }
  demand((await (await send(26, y)).json()).items.length === 0 && snap.get(26) !== snap.get(25))
  const r = await (
    await send(27, { ...mcp, accept: 'application/json, text/event-stream' }, call)
  ).json()
  demand(!r.error && !r.result.isError)
  await verifySlots(27)

  step = 'step-8 logout-and-reconcile'
  demand((await send(28, y, {})).status === 204)
  demand((await send(29, mcp)).status === 401 && snap.get(29) !== snap.get(28))
  demand((await send(30, x, {})).status === 204)
  await verifySlots(30)
  await totals(1)
  await idle()
  demand(
    await scalar(
      'select count(*)=0 from grants where revoked_at is null and expires_at>clock_timestamp()',
    ),
  )
  console.log('PASS all 49 remaining units (cumulative 297/300). End of schedule.')
} catch (e) {
  console.error('STOP', step, /^[A-Z0-9]{5}$/.test(e.code ?? '') ? e.code : 'check', 'Do not rerun')
  process.exitCode = 1
} finally {
  if (db) await db.end().catch(() => {})
}
