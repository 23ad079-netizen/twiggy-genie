import { ChatEvent } from '@twiggy/contracts'
export async function consume(response, id, emit) {
  if (!response.headers.get('content-type')?.startsWith('application/x-ndjson'))
    throw Error('INVALID_STREAM')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = '',
    started = false,
    done = false
  try {
    for (;;) {
      const part = await reader.read()
      if (part.done) break
      buffer += part.value
      const lines = buffer.split('\n')
      buffer = lines.pop()
      if (buffer.length > 262144) throw Error('INVALID_STREAM')
      for (const line of lines) {
        const e = ChatEvent.parse(JSON.parse(line))
        const start = ['turn_started', 'recovery'].includes(e.type)
        if (done || e.turn_id !== id || start === started) throw Error('INVALID_STREAM')
        started = true
        done = e.type === 'done'
        emit(e)
      }
    }
    if (!done || buffer) throw Error('INTERRUPTED')
  } finally {
    await reader.cancel().catch(() => {})
  }
}
export const current = (q, c, now) =>
  !!q &&
  q.cart.cart_id === c?.cart_id &&
  q.cart.version === c.version &&
  q.cart.policy_revision === c.policy_revision &&
  !c.policy_blocked &&
  !c.blockers.length &&
  Date.parse(q.expires_at) > now
