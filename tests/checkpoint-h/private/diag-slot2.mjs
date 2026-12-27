import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { project, demand, stamp, route } from './policy.mjs'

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

const mode = process.argv[2]
const host = process.argv[3]
demand(['check-sign', 'send-slot2'].includes(mode))
if (mode === 'check-sign') {
  recoverSign()
  console.log('PASS DPAPI H_SIGN recovery verified (64-hex, unprinted)')
  process.exit(0)
}

demand(
  process.version === 'v24.24.0' &&
    process.env.NODE_EXTRA_CA_CERTS &&
    fs.existsSync(process.env.NODE_EXTRA_CA_CERTS),
)
demand(new RegExp('^' + project + '-[a-z0-9]+-[a-z0-9-]+\\.vercel\\.app$').test(host ?? ''))
const sign = recoverSign()
const bypass = await input('Isolated project automation bypass only')
demand(/^[a-zA-Z0-9_-]{20,}$/.test(bypass))

const origin = 'https://' + host
const [target, method, path] = route(2, 0)
const body = JSON.stringify({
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
})
const headers = {
  origin,
  'content-type': 'application/json',
  'x-vercel-protection-bypass': bypass,
  'x-h-path': path,
}
headers['x-h-ticket'] = stamp(sign, origin, 2, 0, method, path, headers, body)
const t0 = performance.now()
const r = await fetch(origin + '/api/' + target, {
  method,
  headers,
  body,
  redirect: 'error',
  signal: AbortSignal.timeout(28500),
})
const payload = await r.json().catch(() => ({}))
console.log(
  JSON.stringify({
    host,
    slot: 2,
    status: r.status,
    ms: Math.round(performance.now() - t0),
    boot: r.headers.get('x-h-boot'),
    seq: r.headers.get('x-h-sequence'),
    errorCode: /^[A-Z0-9_]{1,32}$/.test(payload?.error?.code ?? '')
      ? payload.error.code
      : undefined,
    hasCookie: r.headers.getSetCookie().some((c) => c.startsWith('__Host-twiggy=')),
  }),
)
