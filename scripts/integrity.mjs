import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const baseline = json('reports/phase-1b-baseline.json')
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const verify = (file, expected, bytes = readFileSync(file)) =>
  assert.equal(hash(bytes), expected, file)
const loadManifest = (file, expected) => {
  const raw = readFileSync(file)
  // Historical LF manifests can be checked out as CRLF by Git for Windows.
  if (
    hash(raw) !== expected &&
    (file.startsWith('reports/remediation-') || file.startsWith('reports/nl-remediation-'))
  )
    verify(file, expected, Buffer.from(raw.toString().replaceAll('\r\n', '\n')))
  else verify(file, expected, raw)
  const files = new Map()
  for (const row of raw.toString().trim().split(/\r?\n/)) {
    const match = /^([0-9a-f]{64})  ([a-zA-Z0-9./_-]+)$/.exec(row)
    assert(
      match && !match[2].startsWith('/') && !match[2].includes('..') && !files.has(match[2]),
      file,
    )
    files.set(match[2], match[1])
  }
  return files
}
verify(
  'reports/phase-1b-baseline.json',
  '757e236a48e5d24e9bd8db8da4750c8ba30d018c346f4443bed907e850168e83',
)
const prior = loadManifest(
  'reports/recovery-fix-release-files.sha256',
  '59f4c041215394bdcfc96561a167291ddae18c2a8a2519ab50c81089f99e0a9f',
)
const release = loadManifest(
  'reports/remediation-release-v1.sha256',
  '47cbe45a1ae43055574f223a5026a4751fc1fd6c47f7dc9e0984746f04c2b552',
)
const oldSupport = loadManifest(
  'reports/remediation-support-v1.sha256',
  '515bc6fd01f38500f828704cdbe5aaae0afd54266c3486aaf6751c04db74c060',
)
const supporting = loadManifest(
  'reports/remediation-support-v2.sha256',
  'e5416c9f3402cce2d5d09612ed4ed4e7e1135463c575630a2437cd47e5d5a5de',
)
assert.equal(supporting.size, 24)
for (const [file, digest] of oldSupport) {
  assert(supporting.has(file))
  if (!['evals/runner.ts', 'evals/vnext.mjs', 'tests/agent/remediation.mjs'].includes(file))
    assert.equal(supporting.get(file), digest, file)
}
assert.equal(prior.size, 72)
assert.deepEqual([...prior.keys()], [...release.keys()])
const changed = new Set([
  'apps/server/src/agent/controller.ts',
  'apps/server/src/agent/proposals.ts',
  'apps/server/src/agent/turns.ts',
  'apps/web/src/App.jsx',
  'packages/contracts/src/http.ts',
])
for (const [file, digest] of release) {
  if (!changed.has(file)) assert.equal(digest, prior.get(file), file)
}
const candidate = loadManifest(
  'reports/nl-remediation-release.sha256',
  'd102985c2226b5541ddcb11d2789ca0ee83b57063e1154290bd57fe0d9c9ef21',
)
const nlTests = loadManifest(
  'reports/nl-remediation-support.sha256',
  'bc74fb0a7dd5a3c2502fd92c9645427451c19fa012200d117dff97e3e10fcc36',
)
assert.deepEqual([...candidate.keys()], [...release.keys()])
assert.deepEqual([...nlTests.keys()].slice(0, supporting.size), [...supporting.keys()])
const composed = loadManifest(
  'reports/nl-composition-release.sha256',
  '9f4da4a6d80409d61ff598244820b04ed52c6e036837478b199bd86e82c18b90',
)
const composedTests = loadManifest(
  'reports/nl-composition-support.sha256',
  'cee3dbdeb5c45c1c8f035839d45da9f99903eebd935eaa924acaf5c613091511',
)
assert.deepEqual([...composed.keys()], [...candidate.keys()])
assert.deepEqual([...composedTests.keys()], [...nlTests.keys()])
const edits = new Set([
  'apps/server/src/agent/controller.ts',
  'apps/server/src/agent/proposals.ts',
  'tests/agent/nl.mjs',
  'tests/agent/nl.test.ts',
  'tests/agent/nl-cases.mjs',
  'tests/browser/run.mjs',
  'tests/browser/scenario.js',
])
for (const [file, digest] of [...composed, ...composedTests]) {
  verify(file, digest)
  if (edits.has(file)) continue
  const previous = candidate.get(file) ?? nlTests.get(file)
  if (previous !== digest)
    verify(file, previous, Buffer.from(readFileSync(file, 'utf8').replaceAll('\r\n', '\n')))
}
console.log('Composition inventories verified', composed.size, composedTests.size)
assert.equal(Object.keys(baseline).length, 80)
let original = 0
for (const [file, digest] of Object.entries(baseline)) {
  if (supporting.has(file)) continue
  verify(file, digest)
  original++
}
const fixture = 'tests/evals/classifier.test.ts'
assert(supporting.has(fixture))
assert.throws(
  () =>
    verify(
      fixture,
      supporting.get(fixture),
      Buffer.concat([readFileSync(fixture), Buffer.from('unauthorized change')]),
    ),
  { code: 'ERR_ASSERTION' },
)
console.log(
  'Verified historical pins, unchanged baseline',
  original,
  'release',
  release.size,
  'support',
  supporting.size,
  'tamper rejected',
)
const lock = json('package-lock.json').packages
const root = json('package.json')
assert.deepEqual(root.workspaces, lock[''].workspaces)
const installed =
  existsSync('node_modules/.package-lock.json') || process.argv.includes('--installed')
for (const dir of ['', ...root.workspaces]) {
  const manifest = json(`${dir ? `${dir}/` : ''}package.json`)
  if (dir) assert.equal(lock[`node_modules/${manifest.name}`].resolved, dir)
  for (const group of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    assert.deepEqual(manifest[group] ?? {}, lock[dir][group] ?? {})
    for (const [name, version] of Object.entries(manifest[group] ?? {})) {
      const path = `node_modules/${name}`
      const entry = lock[path]
      assert.match(version, /^\d+\.\d+\.\d+$/)
      assert.equal((entry.link ? lock[entry.resolved] : entry).version, version, name)
      if (!entry.link) assert.match(entry.integrity, /^sha512-/)
      if (installed && (group !== 'optionalDependencies' || process.platform === 'win32'))
        assert.equal(json(`${path}/package.json`).version, version, name)
    }
  }
}
console.log('Direct pins and workspace links match lock. Installed versions checked:', installed)
