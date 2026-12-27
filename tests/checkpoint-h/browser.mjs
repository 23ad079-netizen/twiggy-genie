import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import fs from 'node:fs'
import { resolve, dirname } from 'node:path'
import assert from 'node:assert/strict'
import { createInterface } from 'node:readline'
let origin
const production = 'https://twiggy-genie-staging-five.vercel.app',
  root = fs.realpathSync('.twiggy')
const clients = [],
  urls = [],
  counts = { browser: 0, life: 0, recovery: 0, transport: 0 }
let step = 'start',
  frozen = false,
  fatal = false,
  permit = '',
  phase = 'checkout',
  order,
  extra,
  initial
const payloads = [],
  cap = { browser: 22, life: 48, recovery: 23, transport: 0 }
function freeze() {
  frozen = true
  permit = ''
}
function stop() {
  fatal = true
  freeze()
}
function arm(path) {
  assert(!frozen && !permit)
  permit = '/api/' + path
}
async function launch() {
  const dir = fs.mkdtempSync(resolve(root, 'check-h-')),
    child = spawn(
      resolve(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
      [
        '--headless=new',
        '--disable-background-networking',
        '--disable-sync',
        '--disable-extensions',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-save-password-bubble',
        '--remote-debugging-port=0',
        '--remote-debugging-address=127.0.0.1',
        '--incognito',
        '--user-data-dir=' + dir,
        'about:blank',
      ],
      { windowsHide: true, stdio: 'ignore' },
    )
  const owner = { dir, child, sockets: [] }
  clients.push(owner)
  const f = resolve(dir, 'DevToolsActivePort')
  for (let i = 0; i < 100 && !fs.existsSync(f); i++) await wait(100)
  owner.port = Number(fs.readFileSync(f, 'utf8').split('\n')[0])
  return attach(owner)
}
async function attach(owner, id) {
  const pages = await (await fetch('http://127.0.0.1:' + owner.port + '/json/list')).json()
  const url = pages.find((p) => p.type === 'page' && (!id || p.id === id)).webSocketDebuggerUrl
  assert(url.startsWith('ws://127.0.0.1:' + owner.port + '/'))
  const ws = new WebSocket(url)
  owner.sockets.push(ws)
  await once(ws, 'open')
  let seq = 0,
    csrf,
    latest,
    first,
    seen = [],
    active = 0
  const pending = new Map()
  const cmd = (method, params = {}) =>
    new Promise((ok, bad) => {
      const id = ++seq
      const timer = setTimeout(() => {
        pending.delete(id)
        bad(Error('timeout'))
      }, 32000)
      pending.set(id, (m) => {
        clearTimeout(timer)
        if (m.error || m.result?.exceptionDetails)
          bad(
            Error(m.error?.message === 'Object reference chain is too long' ? 'chain' : 'command'),
          )
        else ok(m.result)
      })
      ws.send(JSON.stringify({ id, method, params }))
    })
  const chats = new Set()
  ws.onmessage = (e) => handle(e).catch(stop)
  async function handle(e) {
    const m = JSON.parse(e.data)
    if (m.id) {
      pending.get(m.id)?.(m)
      pending.delete(m.id)
      return
    }
    const p = m.params
    if (m.method === 'Network.responseReceived') {
      const r = p.response
      if (new URL(r.url).origin !== origin) return
      const h = Object.entries(r.headers).find(([k]) => k.toLowerCase() === 'x-csrf-token')
      if (h) csrf = h[1]
      const x = new URL(r.url).pathname
      if (x === '/api/chat') chats.add(p.requestId)
      if (r.status >= 400 && !(x === '/api/profile' && r.status === 401)) stop()
    }
    if (m.method === 'Network.loadingFinished' && chats.delete(p.requestId)) {
      const result = await cmd('Network.getResponseBody', { requestId: p.requestId })
      const rows = (
        result.base64Encoded ? Buffer.from(result.body, 'base64').toString() : result.body
      )
        .trim()
        .split('\n')
        .map((x) => JSON.parse(x))
      assert(rows.at(-1).type === 'done')
      for (const row of rows) {
        if (row.type === 'quote') {
          if (row.quote.stage === 'EXTRA') extra = row.quote.display_id
          else initial = row.quote.display_id
        }
        if (row.type === 'receipt') {
          assert(row.order.total === 2058)
          order = row.order.order_id
        }
      }
    }
    if (m.method === 'Network.eventSourceMessageReceived') {
      const d = JSON.parse(p.data)
      seen.push([d.seq, d.status])
      console.log('SSE', d.seq, d.status)
    }
    if (m.method === 'Fetch.requestPaused') {
      const { requestId, request: r } = p
      const u = new URL(r.url),
        x = u.pathname
      const fail = () => cmd('Fetch.failRequest', { requestId, errorReason: 'Aborted' })
      if (u.origin !== origin || x === '/favicon.ico') return fail()
      if (fatal) return fail()
      const g =
        x === '/api/chat'
          ? 'recovery'
          : phase === 'life' || x.startsWith('/api/orders/')
            ? 'life'
            : 'browser'
      if (r.method !== 'GET') {
        if (frozen || r.method !== 'POST' || permit !== x) {
          stop()
          return fail()
        }
        permit = ''
        if (x === '/api/chat') {
          const i = payloads.length,
            d = JSON.parse(r.postData)
          if (
            !d.turn_id ||
            d.message !== ['review', 'confirm', 'confirm'][i] ||
            i > 2 ||
            (i > 0 && (!d.display_id || d.display_id !== (i === 1 ? initial : extra))) ||
            payloads.some((v) => JSON.parse(v).turn_id === d.turn_id)
          ) {
            stop()
            return fail()
          }
          payloads.push(r.postData)
        }
      }
      const n = g === 'recovery' ? 6 : 1
      if (counts[g] + n > cap[g]) {
        stop()
        return fail()
      }
      counts[g] += n
      urls.push(x.startsWith('/api/orders/') ? 'tracking' : x)
      await cmd('Fetch.continueRequest', { requestId })
    }
  }
  await cmd('Network.enable')
  await cmd('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] })
  const run = async (expression) =>
    (await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result
      .value
  const until = async (expression) => {
    for (let i = 0; i < 160; i++) {
      assert(!fatal)
      if (await run('Boolean(' + expression + ')')) return
      await wait(100)
    }
    throw Error('wait')
  }
  const go = async (path) => {
    await cmd('Page.navigate', { url: origin + path })
    await wait(700)
    await until(
      'location.origin===' + JSON.stringify(origin) + '&&document.readyState==="complete"',
    )
  }
  const width = async (width) =>
    cmd('Emulation.setDeviceMetricsOverride', {
      width,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    })
  const key = async (key) => {
    for (const type of ['keyDown', 'keyUp'])
      await cmd('Input.dispatchKeyEvent', {
        type,
        key,
        code: key,
        windowsVirtualKeyCode: key === 'Enter' ? 13 : 9,
        ...(key === 'Enter' && type === 'keyDown' ? { text: '\r' } : {}),
      })
    await wait(80)
  }
  const press = async (label) => {
    for (let i = 0; i < 42; i++) {
      if (
        await run(
          'document.activeElement?.tagName==="BUTTON"&&!document.activeElement.disabled&&document.activeElement.innerText.includes(' +
            JSON.stringify(label) +
            ')',
        )
      ) {
        await key('Enter')
        return
      }
      await key('Tab')
    }
    throw Error('tab')
  }
  const api = async (path, data, expected = 200) => {
    if (data) arm(path)
    const z = JSON.parse(
      await run(
        '(async()=>{const r=await fetch(' +
          JSON.stringify('/api/' + path) +
          ',{redirect:"error",method:"' +
          (data ? 'POST' : 'GET') +
          '",headers:' +
          JSON.stringify({ 'content-type': 'application/json', 'x-csrf-token': csrf ?? '' }) +
          ',body:' +
          JSON.stringify(data ? JSON.stringify(data) : undefined) +
          '});return JSON.stringify([r.status,r.status===204?null:await r.json()])})()',
      ),
    )
    assert.equal(z[0], expected)
    return z[1]
  }
  return { owner, cmd, run, until, go, width, key, press, api, seen }
}
async function signup(w) {
  await w.go('/api/profile')
  const r = await w.api(
    'signup',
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
        address: 'Synthetic kitchen',
      },
    },
    201,
  )
  assert(r.profile.diet === 'veg' && r.profile.budget === 3000 && r.profile.allergens.length === 0)
}
async function fill(w, q) {
  const menu = await w.api('restaurants/R001/menu?quantity=' + q)
  const dish = menu.dishes.find((d) => d.dish_id === 'D0001')
  assert(
    menu.restaurant.is_open &&
      dish.eligible &&
      dish.available &&
      dish.veg_type === 'veg' &&
      !dish.allergens.length &&
      dish.price === 343,
  )
  const c = await w.api('cart')
  assert(!c.items.length)
  const cart = await w.api('cart/items', {
    action: 'add',
    cart_version: c.version,
    dish_id: dish.dish_id,
    quantity: q,
    request_id: randomUUID(),
  })
  assert(cart.total === 343 * q && cart.fee === 0 && !cart.blockers.length && !cart.policy_blocked)
  console.log('live menu eligible, cart', q, cart.total, cart.fee)
}
async function cleanup() {
  for (const { dir, child, sockets } of clients) {
    for (const s of sockets) s.close()
    if (child.exitCode === null) {
      child.kill()
      await once(child, 'exit')
    }
    if (dirname(fs.realpathSync(dir)) === root && dir.startsWith(resolve(root, 'check-h-')))
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 })
  }
}

const stages = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']
async function check(ok) {
  for (let i = 0; i < 220 && !ok() && !fatal; i++) await wait(100)
  assert(!fatal && ok())
}
async function review(b) {
  step = 'signup'
  await signup(b)
  step = 'menu'
  await fill(b, 6)
  step = 'restore'
  await b.width(1180)
  await b.go('/')
  await b.until(
    'document.querySelector(".item")&&document.querySelector("aside").innerText.includes("2,058")',
  )
  assert(await b.run('document.querySelector("aside").innerText.includes("₹0")'))
  step = 'review'
  arm('chat')
  await b.press('Review order')
  await b.until(
    'document.querySelector("aside").innerText.includes("Approve step 1")&&document.querySelector(".trace")',
  )
  await check(() => initial)
  step = 'first'
  arm('chat')
  await b.press('Approve step 1')
  await b.until(
    'document.querySelector("aside").innerText.includes("Final approval")&&!document.querySelector(".tracking")',
  )
  await check(() => extra && extra !== initial)
  console.log('PASS keyboard review, EXTRA distinct display, no tracking', counts)
}
async function totals(sql, n) {
  const [r] = await sql(
    "select (select count(*)::int from orders) n,(select count(*)::int from approval_events) approvals,array_agg(outcome order by outcome) outcomes from requests where operation='PLACE_ORDER'",
  )
  assert.equal(r.n, n)
  assert.equal(r.approvals, n + 1)
  assert.deepEqual(r.outcomes, n ? ['EXTRA_REQUIRED', 'PLACED'] : ['EXTRA_REQUIRED'])
  console.log('local DB orders', n, 'approvals', n + 1, 'receipts', r.outcomes)
}
async function finish(b, sql) {
  step = 'final'
  assert(
    await b.run(
      'document.querySelector("aside").innerText.includes("Final approval")&&document.querySelector("aside").innerText.includes("2,058")',
    ),
  )
  arm('chat')
  await b.press('Final approval')
  await b.until(
    'document.querySelector(".tracking h3")?.innerText.includes("2,058")&&document.querySelector(".tracking li")',
  )
  await check(() => order && b.seen.length)
  assert.deepEqual(b.seen[0], [1, 'PLACED'])
  const tree = (await b.cmd('Accessibility.getFullAXTree')).nodes
  assert(tree.some((n) => n.role?.value === 'log' && n.name?.value === 'Conversation'))
  console.log('PASS tracking, AX conversation log, SSE first', counts)
  if (sql) {
    step = 'serialization'
    await assert.rejects(
      b.run('document.querySelector(".tracking h3")'),
      (e) => e.message === 'chain',
    )
    try {
      assert.fail('controlled')
    } catch {
      freeze()
    }
    assert.throws(() => arm('chat'))
    assert.equal(payloads.length, 3)
    await totals(sql, 1)
    assert(await b.run('Boolean(document.querySelector(".tracking h3"))'))
    console.log('PASS chain reproduced, freeze and session retention')
  }
  phase = 'life'
  step = 'interrupt'
  await b.go('/api/profile')
  const w = await b.api('workspace')
  assert(order && w.order_id === order)
  if (sql) {
    assert(!fatal)
    frozen = false
  }
  const history = b.seen.map(([seq, status], i) => {
    assert(seq === i + 1 && status === stages[i])
    return status
  })
  assert(history.length > 0 && history.length < 5)
  step = 'cursor'
  for (let i = 0; i < 14 && history.length < 5; i++) {
    const cursor = history.length
    const rows = JSON.parse(
      await b.run(
        '(async()=>{const r=await fetch(' +
          JSON.stringify('/api/orders/' + order + '/events') +
          ',{headers:{"Last-Event-ID":"' +
          cursor +
          '"}});if(!r.ok)throw Error();return JSON.stringify((await r.text()).split("\\n").filter(l=>l.startsWith("data: ")).map(l=>{const e=JSON.parse(l.slice(6));return [e.seq,e.status]}))})()',
      ),
    )
    for (const [seq, status] of rows) {
      assert(seq === history.length + 1 && status === stages[seq - 1])
      history.push(status)
    }
    console.log('cursor', cursor, 'through', history.length)
    if (history.length < 5) await wait(10000)
  }
  assert.deepEqual(history, stages)
  step = 'terminal'
  const t = await b.api('orders/' + order)
  assert(t.status === 'DELIVERED')
  assert.deepEqual(
    t.history.map((e) => e.status),
    stages,
  )
  await b.go('/')
  await b.until('document.querySelector(".tracking h3")?.innerText.includes("DELIVERED")')
  assert(
    await b.run(
      'Array.from(document.querySelectorAll(".tracking li"),x=>x.innerText.split(" ·")[0]).join(",")===' +
        JSON.stringify(stages.join(',').replaceAll('_', ' ')),
    ),
  )
  if (sql) await totals(sql, 1)
  assert(!fatal)
  step = 'logout'
  phase = 'checkout'
  await b.api('logout', {}, 204)
  console.log('PASS delivered 5 unique rendered stages and logout', counts)
}
async function execute(sql) {
  const rl = sql ? null : createInterface({ input: process.stdin })
  const it = rl?.[Symbol.asyncIterator]()
  let b
  try {
    b = await launch()
    await review(b)
    if (sql) await totals(sql, 0)
    else if ((await it.next()).value !== 'verified-extra') throw Error()
    await finish(b, sql)
    return counts
  } catch (e) {
    freeze()
    console.log(
      'STOP',
      step,
      e.code ?? e.name,
      e.stack
        ?.split('\n')
        .filter((l) => l.includes('browser.mjs:'))
        .map((l) => l.match(/:\d+:\d+/)?.[0]),
      counts,
      urls,
    )
    if (rl && b) {
      console.log('FROZEN. status (local DOM only) or stop')
      while (true) {
        const line = await it.next()
        if (line.done || line.value === 'stop') break
        if (line.value === 'status')
          console.log(
            'tracking',
            await b.run('Boolean(document.querySelector(".tracking"))').catch(() => false),
            'turns',
            payloads.length,
          )
      }
    }
    throw Error('stopped')
  } finally {
    rl?.close()
    payloads.length = 0
    order = extra = initial = undefined
    await cleanup()
  }
}
export async function slow(w, sql) {
  assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(w.origin))
  origin = w.origin
  const capture = async (b, name) => {
    const { data } = await b.cmd('Page.captureScreenshot', { format: 'png' })
    fs.writeFileSync(resolve(root, 'local-t8-' + name + '.png'), Buffer.from(data, 'base64'))
  }
  try {
    const b = await launch()
    await signup(b)
    await fill(b, 1)
    await b.width(1180)
    await b.go('/')
    await b.until('document.querySelector(".item")')
    arm('chat')
    await b.press('Review order')
    await b.until('document.querySelector(".trace")?.innerText.includes("view_cart")')
    await wait(1500)
    assert((await w.rpc('stats')).held)
    assert(
      await b.run(
        'document.body.innerText.includes("Working on your request")&&!document.querySelector("aside").innerText.includes("Confirm order")',
      ),
    )
    await capture(b, 'wait')
    await w.rpc('interrupt')
    await b.until('document.querySelector("[role=alert]")')
    await capture(b, 'cut')
    assert(
      await b.run(
        '!document.querySelector(".tracking")&&!document.querySelector("aside").innerText.includes("Confirm order")',
      ),
    )
    phase = 'life'
    await b.go('/')
    await b.until(
      'document.querySelector(".item")&&document.querySelector("aside").innerText.includes("Review order")',
    )
    assert(!initial && !order && !fatal)
    phase = 'checkout'
    assert.equal(
      (
        await sql(
          "select 1 from orders union all select 1 from approval_events union all select 1 from requests where operation='PLACE_ORDER'",
        )
      ).length,
      0,
    )
    await b.api('logout', {}, 204)
    return { orders: 0, approvals: 0, logout: 204 }
  } finally {
    payloads.length = 0
    await cleanup()
  }
}
export async function rehearse(url, sql) {
  assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(url) && typeof sql === 'function')
  origin = url
  return execute(sql)
}
if (process.argv[2] === 'hosted-E-once' && process.stdin.isTTY) {
  origin = production
  await execute(null).catch(() => {
    process.exitCode = 1
  })
}
