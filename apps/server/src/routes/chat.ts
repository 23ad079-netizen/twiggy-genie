import { ChatEvent } from '@twiggy/contracts'
import type { Express, Request } from 'express'
import type { Database } from '@twiggy/db/pool'
import { Problem } from '../auth/credentials.ts'
import { reserve } from '../auth/limits.ts'
import { Chat, claim, finish } from '../agent/turns.ts'
import { control } from '../agent/controller.ts'
import { affirmative } from '../agent/proposals.ts'
import type { Planner } from '../agent/providers.ts'
export function chat(
  app: Express,
  db: Database,
  env: NodeJS.ProcessEnv,
  session: (r: Request) => string,
  clock?: () => Date,
  planner?: Planner,
) {
  app.post('/api/chat', async (req, res) => {
    if (env.CHAT_ENABLED !== 'true') throw new Problem(503, 'CHAT_DISABLED')
    if (req.headers.origin !== env.PUBLIC_ORIGIN) throw new Problem(403, 'ORIGIN')
    const parsed = Chat.safeParse(req.body)
    if (!parsed.success) throw new Problem(400, 'INVALID_CHAT')
    const input = parsed.data
    const raw = session(req)
    await reserve(db, 'chat', req.socket.remoteAddress ?? 'local', raw)
    const claimed = await claim(db, raw, req.get('x-csrf-token'), input, affirmative(input.message))
    res.type('application/x-ndjson').set('X-Accel-Buffering', 'no')
    const send = (type: string, data: object) => {
      if (!res.destroyed && !res.writableEnded)
        res.write(JSON.stringify(ChatEvent.parse({ type, turn_id: input.turn_id, ...data })) + '\n')
    }
    if (claimed.replay) {
      res.locals.observe?.('turn_replay')
      send('recovery', claimed.replay)
      send('done', {})
      res.end()
      return
    }
    const t = claimed.turn
    const abort = new AbortController()
    const timer = setTimeout(() => {
      abort.abort()
      res.locals.observe?.('chat_deadline')
    }, 24000)
    res.once('close', () => abort.abort())
    if (res.destroyed || req.aborted) abort.abort()
    const queue: [string, object][] = []
    try {
      send('turn_started', { conversation_id: t.conversation, revision: t.turn })
      const summary = await control(
        db,
        t,
        input.message,
        input.display_id,
        env,
        abort.signal,
        (type, data) => {
          if (type.startsWith('tool_')) send(type, data)
          else queue.push([type, data])
        },
        clock,
        planner,
        input.cart_version,
        res.locals.observe,
      )
      abort.signal.throwIfAborted()
      await finish(db, t, summary)
      res.locals.observe?.('turn_committed')
      for (const [type, data] of queue) {
        if (type === 'text_delta' && 'text' in data && typeof data.text === 'string') {
          for (const text of data.text.match(/\S+\s*/g) ?? []) send(type, { text })
        } else send(type, data)
      }
    } catch (e) {
      const code =
        e instanceof Problem ? e.message : abort.signal.aborted ? 'INTERRUPTED' : 'UNAVAILABLE'
      await finish(db, t, code, true).catch(() => {})
      send('error', { code })
    } finally {
      clearTimeout(timer)
      res.locals.observe?.('chat_timer_cleared')
      send('done', {})
      res.end()
    }
  })
}
