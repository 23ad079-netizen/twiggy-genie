import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { tools } from '@twiggy/contracts'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import assert from 'node:assert/strict'
const names = Object.keys(tools).sort()
export async function openClient(base, token, sse = false) {
  const client = new Client(
    { name: 'twiggy-local-check', version: '1' },
    { versionNegotiation: { mode: sse ? 'legacy' : 'auto' } },
  )
  const modes = new Set()
  const transport = new StreamableHTTPClientTransport(new URL('/mcp', base), {
    requestInit: { headers: { authorization: `Bearer ${token}` }, redirect: 'error' },
    fetch: async (input, init) => {
      const headers = new Headers(init.headers)
      if (sse) headers.set('accept', 'text/event-stream, application/json')
      const response = await fetch(input, { ...init, headers, redirect: 'error' })
      modes.add(
        [
          response.status,
          headers.get('mcp-protocol-version'),
          response.headers.get('content-type'),
        ].join('/'),
      )
      return response
    },
  })
  await client.connect(transport)
  return Object.assign(client, { observed: () => [...modes] })
}
function validate(list) {
  assert.deepEqual(list.map((t) => t.name).sort(), names)
  for (const t of list) {
    const snapshot = JSON.parse(readFileSync(`packages/contracts/snapshots/${t.name}.json`, 'utf8'))
    for (const k of ['inputSchema', 'outputSchema', 'annotations'])
      assert.deepEqual(t[k], snapshot[k])
    assert(t.description.startsWith(snapshot.description))
  }
}
export async function discovery(client) {
  validate((await client.listTools()).tools)
}
export async function invoke(client, name, args = {}, expected) {
  const r = await client.callTool({ name, arguments: args })
  if (r.isError) {
    if (r.structuredContent) assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent)
    const code = r.structuredContent?.error?.code ?? 'INVALID_INPUT'
    if (!expected || expected !== code) console.log('unexpected tool denial', name, code, expected)
    assert.equal(code, expected)
    return code
  }
  assert(!expected)
  assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent)
  return tools[name].outputSchema.parse(r.structuredContent)
}
export async function inspect(base, token, local) {
  const file = `.twiggy/inspect-${randomUUID()}.tmp`
  writeFileSync(
    file,
    JSON.stringify({
      mcpServers: {
        twiggy: { type: 'http', url: `${base}/mcp`, headers: { Authorization: `Bearer ${token}` } },
      },
    }),
    { mode: 0o600, flag: 'wx' },
  )
  try {
    for (const era of ['modern', 'legacy']) {
      let placed
      for (const tool of local
        ? ['list', 'view_cart', 'preview_order', 'track_order']
        : ['list', 'view_cart']) {
        const method = tool === 'list' ? 'tools/list' : 'tools/call'
        if (tool === 'preview_order') await invoke(local, 'add_to_cart', { dish_id: 'D0001' })
        const args = [
          'probes/phase-1/node_modules/@modelcontextprotocol/inspector/clients/launcher/build/index.js',
          '--cli',
          '--config',
          file,
          '--server',
          'twiggy',
          '--protocol-era',
          era,
          '--method',
          method,
          '--format',
          'json',
        ]
        if (method === 'tools/call') args.push('--tool-name', tool)
        if (tool === 'track_order') args.push('--tool-arg', `order_id=${placed.order.order_id}`)
        const runtime =
          process.platform === 'win32' ? 'node_modules/node-win-x64/bin/node.exe' : process.execPath
        const { stdout } = await promisify(execFile)(runtime, args, {
          timeout: 45000,
          windowsHide: true,
          env: { ...process.env, MCP_INSPECTOR_SECRET_STORE: 'memory' },
        })
        const result = JSON.parse(stdout).result
        if (method === 'tools/list') validate(result.tools)
        else {
          assert.deepEqual(result.structuredContent, JSON.parse(result.content[0].text))
          const parsed = tools[tool].outputSchema.parse(result.structuredContent)
          if (tool === 'view_cart') assert.equal(parsed.items.length, 0)
          if (tool === 'preview_order') {
            assert.equal(parsed.stage, 'FINAL')
            placed = await invoke(local, 'place_order', { confirmation_id: parsed.confirmation_id })
            assert.equal(placed.result, 'PLACED')
            console.log('PASS SDK placement of Inspector FINAL', era, placed.order.total)
          }
          if (tool === 'track_order') assert.deepEqual(parsed, placed.order)
        }
        console.log('PASS Inspector', era, method, method === 'tools/list' ? names : tool)
      }
    }
  } finally {
    unlinkSync(file)
  }
}
