import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const baseline = json('reports/phase-1b-baseline.json')
// Preserve the original Phase 1B manifest and pin the approved traceability edit separately.
const readinessTrace = 'a611a0da37b84dddd57e2bc9e97dadf87f6efd1a4e573cb1b8d61a22d4d02b26'
const revised = new Set([
  'IMPLEMENTATION_ROADMAP.md',
  'DETAILED_IMPLEMENTATION_PLAN.md',
  'PHASE_1_EXECUTION_PLAN.md',
  'VERIFICATION_AND_ACCEPTANCE_PLAN.md',
  'reports/phase-1.md',
  'reports/risk-register.md',
])
assert.equal(Object.keys(baseline).length, 80)
let checked = 0
for (const [file, digest] of Object.entries(baseline)) {
  if (revised.has(file)) continue
  if (file === 'REQUIREMENT_TRACEABILITY.md') {
    assert.equal(
      createHash('sha256').update(readFileSync(file)).digest('hex'),
      readinessTrace,
      file,
    )
    console.log('Verified hosted core and local Phase 9 status trace')
    continue
  }
  assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), digest, file)
  checked++
}
console.log(checked, 'unchanged baseline hashes')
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
