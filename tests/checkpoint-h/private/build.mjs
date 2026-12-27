import fs from 'node:fs'
import assert from 'node:assert/strict'
import { resolve, dirname, relative } from 'node:path'
import { sha, demand, project } from './policy.mjs'
const kind = process.argv[2]
demand(['canary', 'bind', 'check'].includes(kind))
const root = resolve('.twiggy', project)
const manifest = 'reports/checkpoint-h-upload.sha256'
const read = (p) => fs.readFileSync(p)
demand(sha(read(manifest)) === '3f1b0198e89fa7e5da2ec5f6fdfe393602dff29fa67db6fe3cb47111e1e89c0b')
const files = new Map()
for (const line of read(manifest).toString().trim().split(/\r?\n/)) {
  const [hash, file] = line.split('  ')
  demand(sha(read(file)) === hash.toLowerCase())
  if (
    file === 'api/index.mjs' ||
    file === 'vercel.json' ||
    file === 'packages/db/neon.mjs' ||
    file.startsWith('scripts/') ||
    (file.startsWith('apps/web/') && !file.endsWith('package.json'))
  )
    continue
  files.set(file, read(file))
}
for (const name of ['entry', 'policy'])
  files.set('h/private/' + name + '.mjs', read('tests/checkpoint-h/private/' + name + '.mjs'))
const mock = read('tests/checkpoint-h/quota.mjs')
  .toString()
  .split('export async function quota(')[0]
demand(mock.includes("GROQ_API_KEY: 'synthetic-only'"))
files.set('h/private/quota.mjs', mock)
for (const letter of ['a', 'b'])
  files.set(
    'api/' + letter + '.mjs',
    "import {handler} from '../h/private/entry.mjs'\nexport default handler('" + letter + "')\n",
  )
files.set(
  'vercel.json',
  JSON.stringify({
    framework: null,
    installCommand: 'npm ci --include=dev --include=optional --ignore-scripts --no-audit --no-fund',
    buildCommand:
      'npm run build -w @twiggy/contracts && npm run build -w @twiggy/db && npm run build -w @twiggy/server && node -e "const fs=require(\\x27fs\\x27);fs.mkdirSync(\\x27public\\x27,{recursive:true});fs.writeFileSync(\\x27public/robots.txt\\x27,\\x27User-agent: *\\\\nDisallow: /\\\\n\\x27)"'.replaceAll(
        '\\x27',
        "'",
      ),
    outputDirectory: 'public',
    regions: ['sin1'],
    functions: {
      'api/*.mjs': {
        includeFiles: 'packages/db/migrations/**',
        maxDuration: 30,
        supportsCancellation: true,
      },
    },
    rewrites: [{ source: '/mcp', destination: '/api/a' }],
  }),
)
const binding = 'h/private/binding.mjs'
let pin = {
  project: 'canary',
  host: sha('ep-canary-pooler.c-1.ap-southeast-1.aws.neon.tech'),
  until: Date.now() + 3600000,
}
if (kind !== 'canary') {
  const link = JSON.parse(read(root + '/.vercel/project.json'))
  const previous = JSON.parse(read('.twiggy/twiggy-review-ZmI5Y2/.vercel/project.json'))
  demand(
    link.orgId === previous.orgId &&
      link.projectId !== previous.projectId &&
      link.projectName === project &&
      /^prj_[\w]+$/.test(link.projectId),
  )
  if (kind === 'bind') {
    demand(/^[a-f0-9]{64}$/.test(process.argv[3]) && process.argv[3] !== pin.host)
    pin = { ...pin, project: link.projectId, host: process.argv[3], until: Date.now() + 7200000 }
  } else {
    pin = JSON.parse(
      read(root + '/' + binding)
        .toString()
        .slice('export const pin='.length),
    )
    demand(
      pin.project === link.projectId &&
        pin.until > Date.now() &&
        pin.until < Date.now() + 7200000 &&
        /^[a-f0-9]{64}$/.test(pin.host),
    )
  }
}
files.set(binding, 'export const pin=' + JSON.stringify(pin))
if (kind === 'canary') fs.mkdirSync(root, { recursive: true })
demand(fs.realpathSync.native(root).toLowerCase() === root.toLowerCase())
for (const path of fs.readdirSync(root, { recursive: true })) {
  const file = path.replaceAll('\\', '/')
  const st = fs.lstatSync(root + '/' + file)
  demand(!st.isSymbolicLink())
  if (st.isFile()) demand(files.has(file) || file === '.vercel/project.json')
}
const lines = []
for (const [file, src] of files) {
  demand(
    !/postgres(?:ql)?:\/\/|gsk_[A-Za-z0-9]{20,}|-----BEGIN .*PRIVATE KEY|twiggy-genie-staging|ep-[a-z0-9-]+\.[\w.-]+\.neon\.tech|dpl_[A-Za-z0-9]{20,}/i.test(
      src.toString(),
    ),
  )
  const target = resolve(root, file)
  demand(!relative(root, target).startsWith('..'))
  if (kind !== 'check') {
    fs.mkdirSync(dirname(target), { recursive: true })
    fs.writeFileSync(target, src)
  }
  assert.equal(sha(read(target)), sha(src))
  lines.push(sha(src) + '  ' + file)
}
const inventory = lines.sort().join('\n') + '\n'
const log = '.twiggy/h-b73162.sha256'
if (kind === 'check') demand(read(log).toString() === inventory)
else fs.writeFileSync(log, inventory)
console.log(kind, lines.length, sha(inventory))
