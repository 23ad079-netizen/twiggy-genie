// Deliberately no SQL client import or connection side effect.
// Return a fresh literal config rather than forwarding URLs, inherited PG* options or redirects.
export const testTarget = 'postgresql://twiggy_test@127.0.0.1:55439/twiggy_test'
export function testDatabase(env: Readonly<Record<string, string | undefined>>) {
  if (
    env.NODE_ENV !== 'test' ||
    env.TEST_DATABASE_URL !== testTarget ||
    Object.keys(env).some(
      (key) =>
        /^(?:PG|.*DATABASE_URL$|.*NEON.*URL$)/i.test(key) &&
        key !== 'TEST_DATABASE_URL' &&
        env[key],
    )
  ) {
    throw Error('Unsafe test database environment')
  }
  return Object.freeze({
    host: '127.0.0.1',
    port: 55439,
    user: 'twiggy_test',
    database: 'twiggy_test',
  })
}

// Positive projection: never serialize caller-provided strings, error objects or nested values.
export function safeLog(input: Readonly<Record<string, unknown>>) {
  const result: Record<string, number | boolean> = {}
  for (const field of ['status', 'elapsed_ms', 'attempt', 'count']) {
    const value = Object.getOwnPropertyDescriptor(input, field)?.value
    if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0)
      result[field] = value
  }
  const retry = Object.getOwnPropertyDescriptor(input, 'retryable')?.value
  if (typeof retry === 'boolean') result.retryable = retry
  return result
}

export function clock(start = '2026-01-01T13:30:00.000Z') {
  let current = Date.parse(start)
  if (!Number.isFinite(current)) throw Error('Invalid clock')
  return {
    now: () => new Date(current),
    advance(ms: number) {
      if (!Number.isSafeInteger(ms) || ms < 0 || !Number.isFinite(new Date(current + ms).getTime()))
        throw Error('Invalid clock advance')
      current += ms
    },
  }
}

export function testId(sequence: number) {
  if (!Number.isSafeInteger(sequence) || sequence < 0 || sequence > 0xffffffffffff)
    throw Error('Invalid sequence')
  return `00000000-0000-4000-8000-${sequence.toString(16).padStart(12, '0')}`
}
