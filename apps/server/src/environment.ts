import { z } from 'zod'
const origin = z.url().refine((s) => {
  const url = new URL(s)
  return (
    url.origin === s &&
    (url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))
  )
})
const base = { NODE_ENV: z.enum(['development', 'test', 'production']), PUBLIC_ORIGIN: origin }
export const Environment = z
  .discriminatedUnion('INFERENCE_PROVIDER', [
    z.object({
      ...base,
      INFERENCE_PROVIDER: z.literal('ollama'),
      OLLAMA_BASE_URL: z.enum(['http://127.0.0.1:11434', 'http://localhost:11434']),
      MODEL_ID: z.literal('qwen3:4b'),
    }),
    z.object({
      ...base,
      INFERENCE_PROVIDER: z.literal('groq'),
      MODEL_ID: z.enum(['qwen/qwen3.8-27b', 'openai/gpt-oss-20b']),
      GROQ_API_KEY: z.string().regex(/\S/),
      GROQ_FREE_CONFIRMED: z.literal('yes'),
    }),
  ])
  .superRefine((env, ctx) => {
    if (
      env.NODE_ENV === 'production' &&
      (!env.PUBLIC_ORIGIN.startsWith('https://') || env.INFERENCE_PROVIDER === 'ollama')
    )
      ctx.addIssue({ code: 'custom', message: 'Hosted mode requires HTTPS and hosted inference' })
  })
export function readEnvironment(source: NodeJS.ProcessEnv) {
  const result = Environment.safeParse(source)
  if (!result.success)
    throw new Error(
      'Invalid environment fields: ' +
        result.error.issues.map((i) => i.path.join('.') || 'hosting').join(', '),
    )
  return result.data
}
