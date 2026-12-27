import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { tools, type ToolName, type ToolOutput, type ToolInput } from '@twiggy/contracts'
import { Problem } from '../auth/credentials.ts'
export type Emit = (type: string, value: object) => void
export async function connect(
  origin: string,
  token: string,
  signal: AbortSignal,
  emit: Emit,
  observe?: (event: string, child?: string) => void,
) {
  const endpoint = new URL('/mcp', origin)
  if (
    endpoint.origin !== origin ||
    !(endpoint.protocol === 'https:' || ['127.0.0.1', 'localhost'].includes(endpoint.hostname))
  )
    throw new Problem(503, 'MCP_ORIGIN')
  const client = new Client({ name: 'twiggy-genie', version: '0.8.0' })
  const transport = new StreamableHTTPClientTransport(endpoint, {
    requestInit: { headers: { authorization: 'Bearer ' + token }, redirect: 'error' },
    fetch: async (input, init) => {
      if (new URL(input instanceof Request ? input.url : input).href !== endpoint.href)
        throw new Problem(503, 'MCP_ORIGIN')
      const response = await fetch(input, {
        ...init,
        signal: AbortSignal.any([
          signal,
          AbortSignal.timeout(10000),
          ...(init?.signal ? [init.signal] : []),
        ]),
        redirect: 'error',
      })
      observe?.('nested_response', response.headers.get('x-request-id') ?? undefined)
      return response
    },
  })
  try {
    await client.connect(transport)
  } catch (e) {
    await client.close()
    throw e
  }
  let calls = 0
  return {
    close: () => client.close(),
    async call<K extends ToolName>(name: K, args: ToolInput<K>): Promise<ToolOutput<K>> {
      signal.throwIfAborted()
      if (++calls > 12) throw new Problem(429, 'TURN_LIMIT')
      const start = performance.now()
      emit('tool_started', { name })
      const result = await client.callTool({ name, arguments: tools[name].inputSchema.parse(args) })
      const elapsed_ms = Math.round(performance.now() - start)
      emit('tool_completed', { name, elapsed_ms, ok: !result.isError })
      if (result.isError) {
        const fault = (result.structuredContent as { error?: unknown } | undefined)?.error as
          | { code?: string; status?: number }
          | undefined
        throw new Problem(
          fault?.status ?? 409,
          /^[A-Z_]{1,48}$/.test(fault?.code ?? '') ? String(fault?.code) : 'TOOL_DENIED',
        )
      }
      return tools[name].outputSchema.parse(result.structuredContent) as ToolOutput<K>
    },
  }
}
