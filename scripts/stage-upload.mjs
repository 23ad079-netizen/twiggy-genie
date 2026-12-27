// Only the reviewed inventory can enter a new, initially empty staging directory.
import { createHash } from 'node:crypto'
import {
  readFileSync,
  realpathSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  lstatSync,
} from 'node:fs'
import { dirname, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
const inventory = readFileSync(process.argv[2]==='checkpoint-h'?'reports/checkpoint-h-upload.sha256':process.argv[2]==='phase-9'?'reports/phase-9-upload.sha256':'reports/phase-7b-upload.sha256', 'utf8').trim().split(/\r?\n/)
const target = mkdtempSync(resolve(tmpdir(), 'twiggy-review-'))
for (const row of inventory) {
  const [expected, name] = row.split('  ')
  assert(/^[a-f0-9]{64}$/i.test(expected) && /^[A-Za-z0-9_./-]+$/.test(name))
  assert(
    !name.includes('..') &&
      !name.startsWith('/') &&
      !/(^|\/)\.(?!vercelignore$)|\.env|\.local|node_modules|\.pem|\.key|\.log|\.tmp|\.csv|^reports|^probes|^tests/.test(
        name,
      ),
  )
  assert(lstatSync(name).isFile() && realpathSync.native(name) === resolve(name))
  const data = readFileSync(name)
  assert.equal(createHash('sha256').update(data).digest('hex'), expected.toLowerCase(), name)
  assert(
    !/postgres(?:ql)?:\/\/[^\s]+@|-----BEGIN [A-Z ]*PRIVATE KEY|gsk_[a-z0-9]{30,}|Bearer [a-z0-9_-]{43}/i.test(
      data.toString(),
    ),
    name,
  )
  const out = resolve(target, name)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, data, { flag: 'wx' })
}
console.log(target)
