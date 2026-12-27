import { expect, it } from 'vitest'
import { readEnvironment } from '../../apps/server/src/environment.ts'
import { clock, safeLog, testDatabase, testId, testTarget } from './guards.ts'

const testEnv = { NODE_ENV: 'test', TEST_DATABASE_URL: testTarget }
it('accepts only the designated disposable endpoint', () => {
  expect(testDatabase(testEnv)).toStrictEqual({
    host: '127.0.0.1',
    port: 55439,
    user: 'twiggy_test',
    database: 'twiggy_test',
  })
  for (const change of [
    { NODE_ENV: 'production' },
    { PGHOST: 'remote' },
    { PGSERVICE: 'prod' },
    { DATABASE_URL: 'production' },
    { MIGRATION_DATABASE_URL: 'production' },
  ]) {
    expect(() => testDatabase({ ...testEnv, ...change })).toThrow()
  }
})
it.each([
  '',
  `${testTarget}?host=remote`,
  `${testTarget}#redirect`,
  testTarget.replace('127.0.0.1', 'localhost'),
  testTarget.replace('55439', '5432'),
  testTarget.replace('127.0.0.1', 'prod.example'),
  testTarget.replace('/twiggy_test@', '/admin@'),
  `${testTarget}/../production`,
])('rejects unsafe endpoint %s', (url) => {
  expect(() => testDatabase({ ...testEnv, TEST_DATABASE_URL: url })).toThrow()
})
it('projects only safe scalar metrics, even with nested secrets or getters', () => {
  const marker = 'synthetic-sensitive-marker'
  const source = {
    status: 401,
    retryable: false,
    headers: { Authorization: `Bearer ${marker}` },
    token: marker,
    password: marker,
    confirmation_id: marker,
    message: marker,
    address: marker,
    raw: new Error(marker),
    count: marker,
    get attempt() {
      throw Error('getter')
    },
  }
  expect(safeLog(source)).toStrictEqual({ status: 401, retryable: false })
  expect(JSON.stringify(safeLog(source))).not.toContain(marker)
})
it('reproduces time and identifiers with no process-global override', () => {
  const c = clock()
  const d = c.now()
  d.setTime(0)
  c.advance(300000)
  expect(c.now().toISOString()).toBe('2026-01-01T13:35:00.000Z')
  expect(() => c.advance(-1)).toThrow()
  expect(testId(1)).toBe('00000000-0000-4000-8000-000000000001')
  expect(() => testId(-1)).toThrow()
})
it('rejects mismatched provider settings and unsafe origins without echoing keys', () => {
  const local = {
    NODE_ENV: 'test',
    PUBLIC_ORIGIN: 'http://127.0.0.1:3000',
    INFERENCE_PROVIDER: 'ollama',
    MODEL_ID: 'qwen3:4b',
    OLLAMA_BASE_URL: 'http://127.0.0.1:11434',
  }
  expect(readEnvironment({ ...local, GROQ_API_KEY: 'secret-marker' })).toEqual(local)
  expect(() => readEnvironment({ ...local, NODE_ENV: 'production' })).toThrow()
  expect(() => readEnvironment({ ...local, OLLAMA_BASE_URL: 'https://other.invalid' })).toThrow()
  const hosted = {
    ...local,
    PUBLIC_ORIGIN: 'https://example.org',
    NODE_ENV: 'production',
    INFERENCE_PROVIDER: 'groq',
    MODEL_ID: 'qwen/qwen3.8-27b',
    GROQ_API_KEY: 'secret-marker',
  }
  expect(() => readEnvironment(hosted)).toThrow(/^Invalid environment fields: GROQ_FREE_CONFIRMED$/)
  expect(readEnvironment({ ...hosted, GROQ_FREE_CONFIRMED: 'yes' }).MODEL_ID).toBe(hosted.MODEL_ID)
})
