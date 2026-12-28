import { Problem } from '../../apps/server/dist/auth/credentials.js'
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { writeFileSync, readFileSync, mkdtempSync, existsSync, rmSync, realpathSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import express from 'express'
import assert from 'node:assert/strict'
import { transaction } from '../../packages/db/pool.ts'
import { application } from '../../apps/server/dist/app.js'
import { reserveInference } from '../../apps/server/dist/agent/quota.js'
// Connect exclusively to this disposable test process, never the owner's browser.
async function capture(profile, origin, step) {
  const port = Number(readFileSync(resolve(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0])
  assert(Number.isInteger(port) && port > 0 && port <= 65535)
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
  const page = pages.find((p) => p.type === 'page' && p.url === origin + '/test')
  assert(page.webSocketDebuggerUrl.startsWith('ws://127.0.0.1:' + port + '/'))
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  try {
    await once(ws, 'open')
    const tab = step.startsWith('keyboard-')
    const key = step === 'keyboard-enter' ? 'Enter' : step === 'keyboard-escape' ? 'Escape' : 'Tab'
    const keys = {
      key,
      code: key,
      windowsVirtualKeyCode: key === 'Enter' ? 13 : key === 'Escape' ? 27 : 9,
      modifiers: step === 'keyboard-back' ? 8 : 0,
    }
    const message = once(ws, 'message')
    ws.send(
      JSON.stringify(
        tab
          ? {
              id: 1,
              method: 'Input.dispatchKeyEvent',
              params: { type: 'keyDown', ...keys, ...(key === 'Enter' ? { text: '\r' } : {}) },
            }
          : {
              id: 1,
              method: 'Page.captureScreenshot',
              params: {
                format: 'png',
                clip: {
                  x: 0,
                  y: 0,
                  width: step === 'tracking-mobile' ? 390 : step === 'mobile-review' ? 375 : 1180,
                  height: 900,
                  scale: 1,
                },
              },
            },
      ),
    )
    const response = JSON.parse((await message)[0].data)
    assert(response.result)
    if (!tab)
      writeFileSync(
        'reports/nl-' +
          (process.env.LOCAL_BROWSER_SUITE === 'language' ? 'composition-' : '') +
          step +
          '.png',
        Buffer.from(response.result.data, 'base64'),
      )
    else
      ws.send(
        JSON.stringify({
          id: 2,
          method: 'Input.dispatchKeyEvent',
          params: { type: 'keyUp', ...keys },
        }),
      )
  } finally {
    ws.close()
  }
}
export async function browser(db, owner, focusOnly = false) {
  await reserveInference(db, 'local', 'fixture', 300)
  const shell = express(),
    server = createServer(shell).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const env = {
    NODE_ENV: 'test',
    PUBLIC_ORIGIN: origin,
    CHAT_ENABLED: 'true',
    QUOTE_KEY_VERSION: 'test',
    QUOTE_KEY: randomBytes(32).toString('base64'),
  }
  const root = realpathSync('.twiggy'),
    profile = mkdtempSync(resolve(root, 'browser-'))
  let elapsed = 0
  let plans = 0
  const language = !focusOnly && process.env.LOCAL_BROWSER_SUITE === 'language'
  const extended = !focusOnly && process.env.LOCAL_BROWSER_SUITE === 'memory'
  let limitOnce = extended
  let inject = !extended,
    child,
    timer,
    cut = false,
    stream = true,
    reconnected = false,
    nested = 0
  try {
    const result = new Promise((ok, no) => {
      timer = setTimeout(() => no(Error('timeout')), 65000)
      shell.get('/test', (_, r) =>
        r.send(
          '<style>body{margin:0}iframe{border:none}</style><iframe src="/deep" width="1180" height="900"></iframe><script type="module" src="/scenario.js"></script>'.replace(
            'src="/deep"',
            language
              ? 'data-language="yes" src="/deep"'
              : extended
                ? 'data-memory="yes" src="/deep"'
                : focusOnly
                  ? 'data-focus="yes" src="/deep"'
                  : 'src="/deep"',
          ),
        ),
      )
      shell.get('/scenario.js', (_, r) => r.sendFile(resolve('tests/browser/scenario.js')))
      shell.post('/step/:step', async (req, res) => {
        const s = req.params.step
        if (/^[a-z0-9_-]{1,45}$/i.test(s)) console.log('browser', s)
        if (s === 'overnight') elapsed = 6 * 3600000
        if (s === 'delivered-clock') elapsed += 151000
        if (s === 'cut') cut = true
        if (
          [
            'composed-idli',
            'composed-dinner',
            'language-swap',
            'language-budget',
            'language-unknown',
            'language-review',
            'mixed-history',
            'usual-preview',
            'tracking-mobile',
            'approve',
            'mobile-review',
            'welcome',
            'keyboard-back',
            'keyboard-escape',
            'keyboard-tab',
            'keyboard-enter',
          ].includes(s)
        ) {
          try {
            await capture(profile, origin, s)
          } catch {
            no(Error('Chrome capture failed'))
          }
        }
        res.end()
        if (s === 'passed') ok()
        if (s === 'failed') no(Error('browser assertion'))
      })
    })
    shell.use((req, res, next) => {
      if (req.url === '/mcp') nested++
      if (req.url.endsWith('/events')) {
        if (req.headers['last-event-id'] === '1') reconnected = true
        if (stream) {
          stream = false
          const write = res.write.bind(res)
          res.write = (data) => {
            write(data)
            res.end()
            return true
          }
        }
      }
      if (cut && req.url === '/api/chat') {
        const write = res.write.bind(res)
        res.write = (data) => {
          if (String(data).includes('"type":"receipt"')) {
            cut = false
            res.destroy()
            return false
          }
          return write(data)
        }
      }
      if (req.url.endsWith('/menu')) {
        const json = res.json.bind(res)
        res.json = (x) => {
          if (x.restaurant && inject) {
            inject = false
            x.restaurant.name = '<img src=x onerror=alert(1)>'
          }
          return json(x)
        }
      }
      next()
    })
    shell.use(
      application(
        db,
        env,
        () => {},
        focusOnly ? undefined : () => new Date(Date.parse('2026-06-02T19:00:00+05:30') + elapsed),
        focusOnly
          ? async () => {
              plans++
              assert.fail('unexpected model')
            }
          : async (p) => {
              if (limitOnce) {
                limitOnce = false
                throw new Problem(429, 'MODEL_LIMIT')
              }
              return { action: 'search', query: p.query, quantity: p.quantity }
            },
      ),
    )
    shell.use(express.static('apps/web/dist'))
    shell.get('/deep', (_, r) =>
      r.send(
        focusOnly
          ? readFileSync('apps/web/dist/index.html', 'utf8')
          : readFileSync('apps/web/dist/index.html', 'utf8').replace(
              '<head>',
              `<head><script>Date.now=()=>Date.parse('2026-06-02T19:00:00+05:30')+performance.now()</script>`,
            ),
      ),
    )
    const exe = resolve(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe')
    assert(existsSync(exe))
    child = spawn(
      exe,
      [
        '--headless=new',
        '--remote-debugging-address=127.0.0.1',
        '--remote-debugging-port=0',
        '--window-size=1300,1060',
        '--force-device-scale-factor=1',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--disable-sync',
        '--disable-extensions',
        '--user-data-dir=' + profile,
        origin + '/test',
      ],
      { stdio: 'ignore', windowsHide: true },
    )
    await Promise.race([
      result,
      once(child, 'exit').then(() => {
        throw Error('browser exit')
      }),
    ])
    if (focusOnly) {
      assert(nested > 0)
      return { plans, nested }
    }
    if (!extended && !language) assert(reconnected && !cut && nested > 8)
    const data = await transaction(
      owner,
      async (c) =>
        (
          await c.query(
            "select count(*)::int as orders,count(*) filter(where status='CANCELLED')::int as cancelled,(select count(*)::int from approval_events) approvals,(select count(*)::int from grants where purpose='GENIE' and revoked_at is null) active from orders",
          )
        ).rows[0],
    )
    console.log('local reconciliation', data, 'nested HTTP', nested)
    if (extended || language) {
      assert.deepEqual(data, { orders: 1, cancelled: 0, approvals: 1, active: 0 })
      return
    }
    assert.deepEqual(data, { orders: 3, cancelled: 1, approvals: 4, active: 0 })
    const rows = await transaction(
      owner,
      async (c) =>
        (
          await c.query(
            "select (select count(*)::int from profiles where memory_enabled) consent, count(*)::int from orders where status='DELIVERED'",
          )
        ).rows,
    )
    assert.deepEqual(rows, [{ consent: 1, count: 1 }])
    console.log('verified delivered and opt-in', rows)
  } finally {
    clearTimeout(timer)
    if (child && child.exitCode === null) {
      child.kill()
      await once(child, 'exit')
    }
    server.closeAllConnections()
    server.close()
    if (dirname(realpathSync(profile)) === root && profile.startsWith(resolve(root, 'browser-')))
      rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 })
  }
}
