import { KnownAllergen, Limits } from '@twiggy/contracts'
import { z } from 'zod'
import type { Database } from '@twiggy/db/pool'
import { Problem } from '../auth/credentials.ts'
import { proposal } from './proposals.ts'
import { reserveInference } from './quota.ts'
export type Prompt = { query: string; quantity: number; limits: object; focus: string | null }
export type Planner = (prompt: Prompt, signal: AbortSignal) => Promise<unknown>
export function provider(db: Database, env: NodeJS.ProcessEnv, send = fetch): Planner {
  return async (input, signal) => {
    const name = env.INFERENCE_PROVIDER ?? 'ollama'
    const local = name === 'ollama'
    const model = env.MODEL_ID ?? (local ? 'qwen3:4b' : 'qwen/qwen3.8-27b')
    const key = env.GROQ_API_KEY
    if (
      local
        ? model !== 'qwen3:4b' || env.TWIGGY_HOSTED === 'enabled' || env.NODE_ENV === 'production'
        : name !== 'groq' ||
          !key ||
          env.GROQ_FREE_CONFIRMED !== 'true' ||
          !['qwen/qwen3.8-27b', 'openai/gpt-oss-20b'].includes(model)
    )
      throw new Problem(503, 'MODEL_DISABLED')
    const safe = Limits.parse(input.limits)
    if (safe.allergens?.some((a) => !KnownAllergen.safeParse(a).success))
      throw new Problem(409, 'UNKNOWN_RESTRICTION')
    const messages = [
      {
        role: 'system',
        content:
          'Propose a food search. Copy dish or cuisine and quantity exactly. You may remove only introductory conversational wording. Keep every food qualifier. If ambiguous set action clarify. Never modify limits or approve anything. Return only the requested object.',
      },
      {
        role: 'user',
        content: JSON.stringify({
          query: input.query,
          quantity: input.quantity,
          limits: safe,
          focus: input.focus,
        }),
      },
    ]
    const schema = z.toJSONSchema(proposal)
    const body = JSON.stringify(
      local
        ? {
            model,
            stream: false,
            think: false,
            messages,
            format: schema,
            options: { temperature: 0, num_predict: 192 },
          }
        : {
            model,
            messages,
            temperature: 0,
            reasoning_effort: model.startsWith('qwen/') ? 'none' : 'low',
            max_completion_tokens: 512,
            tools: [{ type: 'function', function: { name: 'propose', parameters: schema } }],
            tool_choice: 'required',
          },
    )
    await reserveInference(db, name, model, Buffer.byteLength(body) + 768)
    const r = await send(
      local ? 'http://127.0.0.1:11434/api/chat' : 'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(!local ? { authorization: 'Bearer ' + key } : {}),
        },
        body,
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
      },
    )
    if (!r.ok) {
      await r.body?.cancel()
      if (r.status === 429) {
        const raw = r.headers.get('retry-after') ?? '60'
        const seconds = Number(raw) || Math.ceil((Date.parse(raw) - Date.now()) / 1000) || 60
        await reserveInference(db, name, model, 1, Math.max(60, seconds))
        throw new Problem(429, 'MODEL_LIMIT')
      }
      throw new Problem(503, 'MODEL_UNAVAILABLE')
    }
    try {
      const data = await r.json()
      if (local) return proposal.parse(JSON.parse(data.message.content))
      const calls = data.choices[0].message.tool_calls
      if (calls.length !== 1 || calls[0].function.name !== 'propose')
        throw new Problem(503, 'MODEL_INVALID')
      return proposal.parse(JSON.parse(calls[0].function.arguments))
    } catch {
      throw new Problem(503, 'MODEL_INVALID')
    }
  }
}
