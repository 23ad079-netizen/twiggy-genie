import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve, dirname, relative } from 'node:path'
function validate(file, root, source, allowed) {
  if (
    /\b(?:process|require|import\s*[(.]|GROQ_API_KEY|DATABASE_URL)\b|\bimport\s*[(.]/.test(source)
  )
    throw Error(file)
  for (const [, id] of source.matchAll(/\b(?:from|import)\s*['"]([^'"]+)['"]/g)) {
    if (allowed.includes(id)) continue
    if (!id.startsWith('.') || relative(root, resolve(dirname(file), id)).startsWith('..'))
      throw Error(file)
  }
}
for (const [root, allowed] of [
  ['apps/web/src', ['react', 'react-dom/client', '@twiggy/contracts']],
  ['packages/contracts/src', ['zod']],
]) {
  for (const item of readdirSync(root, { recursive: true })) {
    if (!/\.[cm]?[jt]sx?$/.test(item)) continue
    const file = resolve(root, item)
    validate(file, root, readFileSync(file, 'utf8'), allowed)
  }
  for (const bad of [
    "export * from '../../server/src/environment.ts'",
    "import 'pg'",
    "import('drizzle-orm')",
    'process.env.KEY',
    'import.meta.env',
  ])
    assert.throws(() => validate(`${root}/entry.ts`, root, bad, allowed))
}
console.log('Source boundaries and rejection controls passed')
