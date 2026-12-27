import { test } from 'node:test'
import assert from 'node:assert/strict'
import { provider } from '../../apps/server/dist/agent/providers.js'
const prompt = { query: 'dosa', quantity: 1, limits: { diet: 'veg' }, focus: null }
const signal = new AbortController().signal
const db = {
  connect: async () => ({
    release() {},
    async query(sql) {
      return { rows: sql.startsWith('SELECT clock') ? [{ t: new Date() }] : [] }
    },
  }),
}
const env = {
  INFERENCE_PROVIDER: 'groq',
  GROQ_FREE_CONFIRMED: 'true',
  GROQ_API_KEY: 'synthetic-test-only',
}
test('hosted Ollama, unsupported providers and missing free confirmation fail closed', async () => {
  for (const options of [
    { NODE_ENV: 'production' },
    { TWIGGY_HOSTED: 'enabled' },
    { ...env, MODEL_ID: 'unknown' },
    { ...env, INFERENCE_PROVIDER: 'other' },
    { ...env, GROQ_FREE_CONFIRMED: 'false' },
  ]) {
    await assert.rejects(
      provider(db, options, () => assert.fail())(prompt, signal),
      /MODEL_DISABLED/,
    )
  }
})
test('Groq tool schema, no secret in prompt, no redirects', async () => {
  const data = await provider(db, env, async (url, init) => {
    assert.equal(new URL(url).host, 'api.groq.com')
    assert(!init.body.includes('synthetic-test-only'))
    assert.equal(JSON.parse(init.body).reasoning_effort, 'none')
    assert.equal(init.redirect, 'error')
    return Response.json({
      choices: [
        {
          message: {
            tool_calls: [
              {
                function: {
                  name: 'propose',
                  arguments: JSON.stringify({ action: 'search', quantity: 1, query: 'dosa' }),
                },
              },
            ],
          },
        },
      ],
    })
  })(prompt, signal)
  assert.equal(data.query, 'dosa')
})
test('429 and malformed output never trigger fallback', async () => {
  let calls = 0
  await assert.rejects(
    provider(db, env, async () => {
      calls++
      return new Response(null, { status: 429, headers: { 'retry-after': '120' } })
    })(prompt, signal),
    /MODEL_LIMIT/,
  )
  assert.equal(calls, 1)
  await assert.rejects(
    provider(db, {}, async () =>
      Response.json({ message: { content: '{"action":"place_order"}' } }),
    )(prompt, signal),
  )
})
