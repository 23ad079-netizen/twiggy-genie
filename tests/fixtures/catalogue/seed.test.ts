import { expect, it } from 'vitest'
import { stage, csvCell, hours } from '../../../packages/db/seed.ts'
import { openPool } from '../../../packages/db/pool.ts'
import { toPaise } from '../../../packages/contracts/src/primitives.ts'
it('serializes v1 booleans and escaped fields exactly', () => {
  expect(csvCell(true, 'is_open')).toBe('True')
  expect(csvCell(false, 'jain_friendly')).toBe('False')
  expect(csvCell('a,"b"', 'name')).toBe('"a,""b"""')
})
it('validates time ranges', () => {
  hours.parse('00:00-23:59')
  for (const x of ['23:60-01:00', '00:00-00:00', '24:00-01:00'])
    expect(hours.safeParse(x).success).toBe(false)
})
it('preserves raw catalogue counts and integer price', () => {
  const data = stage()
  expect(data.menu[0]?.price).toBe(toPaise(343))
  expect(data.menu.filter((d) => d.spice_level === 0)).toHaveLength(430)
  expect(data.places).toHaveLength(120)
})
it('fails closed on unexpected bytes', () => {
  expect(() => stage(() => Buffer.from('[]'))).toThrow('Dataset drift')
})
it('rejects non-project database targets without connecting', () => {
  const config = {
    host: '127.0.0.1',
    port: 55439,
    user: 'twiggy_test',
    password: 'a'.repeat(64),
    database: 'twiggy_dev',
  }
  for (const override of [
    { host: 'remote' },
    { database: 'customer' },
    { port: 5432 },
    { connectionString: 'other' },
  ])
    expect(() => openPool({ ...config, ...override })).toThrow()
})
