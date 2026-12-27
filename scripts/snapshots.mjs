import { mkdir, writeFile } from 'node:fs/promises'
import { z } from 'zod'
import { tools } from '../packages/contracts/src/tools.ts'

const out = new URL('../packages/contracts/snapshots/', import.meta.url)
await mkdir(out, { recursive: true })
for (const [name, tool] of Object.entries(tools)) {
  const contract = {
    name,
    description: tool.description,
    annotations: tool.annotations,
    inputSchema: z.toJSONSchema(tool.inputSchema, { io: 'input' }),
    outputSchema: z.toJSONSchema(tool.outputSchema),
  }
  await writeFile(new URL(`${name}.json`, out), `${JSON.stringify(contract, null, 2)}\n`)
}
