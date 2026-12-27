import { readFileSync, readdirSync } from 'node:fs'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { Client, InMemoryTransport } from '@modelcontextprotocol/client'
import { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { it, expect } from 'vitest'
import {
  tools,
  http,
  ChatEvent,
  Edit,
  Placement,
  toPaise,
  toRupees,
  Profile,
  OrderEvent,
  Failure,
  type ToolName,
} from '../../packages/contracts/src/index.ts'
import { testId } from '../support/guards.ts'

const dir = 'packages/contracts/snapshots/'
const snapshot = (name: string) => JSON.parse(readFileSync(`${dir + name}.json`, 'utf8'))
const id = testId(2)
const restaurant = {
  restaurant_id: 'R001',
  name: 'Example',
  summary: 'Local food',
  city: 'Delhi',
  cuisine: 'Indian',
  rating: 4,
  open_hours: '08:00-21:00',
  is_open: true,
  fee: 0,
}
const dish = {
  dish_id: 'D0001',
  name: 'Rice',
  summary: 'Plain',
  veg_type: 'veg',
  jain_friendly: true,
  spice_level: 0,
  allergens: [],
  price: 1.15,
  prep_minutes: 5,
  rating: 4,
  available: true,
  eta_minutes: 7,
  eligible: true,
  reasons: [],
}
const cart = {
  cart_id: id,
  version: 1,
  policy_revision: 1,
  policy_blocked: false,
  restaurant_id: 'R001',
  items: [{ dish, quantity: 1, line_total: 1.15 }],
  subtotal: 1.15,
  fee: 0,
  total: 1.15,
  eta_minutes: 7,
  limits: {},
  blockers: [],
}
const quote = {
  cart,
  confirmation_id: 'opaque',
  expires_at: '2026-01-01T13:35:00Z',
  stage: 'FINAL',
  requires_extra: false,
  delivery_summary: 'Home',
}
const order = {
  order_id: id,
  status: 'PLACED',
  total: 1.15,
  eta_minutes: 7,
  history: [{ status: 'PLACED', at: quote.expires_at }],
  can_cancel: true,
}
const samples = {
  search_restaurants: [
    { limits: { diet: 'veg', max_total: 3 }, quantity: 2 },
    {
      restaurants: [
        { restaurant, best_match: dish, projected_total: 2.3, projected_eta_minutes: 7 },
      ],
    },
  ],
  get_menu: [{ restaurant_id: 'R001' }, { restaurant, dishes: [dish] }],
  add_to_cart: [{ dish_id: 'D0001' }, cart],
  view_cart: [{}, cart],
  preview_order: [{ cart_version: 1 }, quote],
  place_order: [
    { confirmation_id: 'opaque', approved: true },
    { result: 'PLACED', order },
  ],
  track_order: [{ order_id: id }, order],
  cancel_order: [{ order_id: id }, { ...order, status: 'CANCELLED', can_cancel: false }],
} satisfies Record<ToolName, [object, object]>
const ajv = new Ajv2020({ strict: false, multipleOfPrecision: 10 })
ajv.addFormat('uuid', (v) => z.uuid().safeParse(v).success)
ajv.addFormat('date-time', (v) => z.iso.datetime().safeParse(v).success)
it('publishes exactly eight SDK descriptors without execution', async () => {
  expect(Object.keys(tools)).toEqual(Object.keys(samples))
  expect(readdirSync(dir).sort()).toEqual(
    Object.keys(samples)
      .map((n) => `${n}.json`)
      .sort(),
  )
  const server = new McpServer({ name: 'contracts', version: '1' })
  const client = new Client({ name: 'audit', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  try {
    for (const [name, spec] of Object.entries(tools))
      server.registerTool(
        name,
        {
          ...spec,
          inputSchema: spec.inputSchema as z.ZodObject,
          outputSchema: spec.outputSchema as z.ZodObject,
        },
        async () => {
          throw Error('Discovery only')
        },
      )
    await server.connect(b)
    await client.connect(a)
    const result = await client.listTools()
    expect(result.tools.map((t) => t.name).sort()).toEqual(Object.keys(samples).sort())
    for (const t of result.tools) expect(t).toMatchObject(snapshot(t.name))
  } finally {
    await Promise.all([client.close(), server.close()])
  }
})
for (const name of Object.keys(samples) as ToolName[]) {
  it(`${name} round trips both schemas and rejects ownership`, () => {
    const spec = tools[name]
    const stored = snapshot(name)
    expect(stored).toStrictEqual({
      name,
      description: spec.description,
      annotations: spec.annotations,
      inputSchema: z.toJSONSchema(spec.inputSchema, { io: 'input' }),
      outputSchema: z.toJSONSchema(spec.outputSchema),
    })
    for (const side of ['inputSchema', 'outputSchema'] as const) {
      const valid = samples[name][side === 'inputSchema' ? 0 : 1]
      const validate = ajv.compile(stored[side])
      expect(validate(valid), JSON.stringify(validate.errors)).toBe(true)
      expect(spec[side].parse(JSON.parse(JSON.stringify(valid)))).toEqual(valid)
      const extra = { ...valid, user_id: id }
      expect(validate(extra)).toBe(false)
      expect(spec[side].safeParse(extra).success).toBe(false)
    }
  })
}
it('preserves exact evaluator response and diets', () => {
  const api = http['POST /api/eval/token']
  expect(api.outputSchema.parse({ token: 'opaque' })).toStrictEqual({ token: 'opaque' })
  for (const x of [{ token: ' ' }, { token: 'a', expires_at: 1 }, { access_token: 'b' }])
    expect(api.outputSchema.safeParse(x).success).toBe(false)
  const profile = { city: 'Delhi', allergens: ['soy'], budget: 100 }
  for (const diet of ['veg', 'jain', 'nonveg', 'eggetarian'])
    api.inputSchema.parse({ ...profile, diet })
  for (const patch of [{ diet: 'vegan' }, { budget: 1.001 }, { allergens: [' '] }, { user_id: id }])
    expect(api.inputSchema.safeParse({ ...profile, diet: 'veg', ...patch }).success).toBe(false)
  expect(
    Profile.safeParse({ ...profile, diet: 'veg', revision: 0, address: 'Home', lat: 91, lng: 0 })
      .success,
  ).toBe(false)
})
it('keeps decimal and integer boundaries exact', () => {
  for (const p of [0, 1, 10, 29, 115, 200000, 200001, 2147483647])
    expect(toPaise(toRupees(p))).toBe(p)
  for (const n of [-1, NaN, Infinity, 0.001, 1e-7, 21474836.48]) expect(() => toPaise(n)).toThrow()
  for (const n of [-1, 1.2, 2147483648]) expect(() => toRupees(n)).toThrow()
})
it('rejects invalid identifiers, filters, quantities and extra fields', () => {
  for (const [name, x] of [
    ['track_order', { order_id: '1' }],
    ['get_menu', { restaurant_id: 'R1' }],
    ['place_order', { confirmation_id: ' ' }],
    ['search_restaurants', { limits: { owner: id } }],
    ['search_restaurants', { limits: { min_spice: 6 } }],
    ['add_to_cart', { dish_id: 'D4' }],
    ['preview_order', { cart_version: -1 }],
  ] as const)
    expect(tools[name].inputSchema.safeParse(x).success).toBe(false)
  for (const quantity of [0, 1.1, 100, '1'])
    expect(Edit.safeParse({ dish_id: 'D0001', quantity }).success).toBe(false)
})
it('enforces variant rules in Zod and published schemas', () => {
  const edit = ajv.compile(snapshot('add_to_cart').inputSchema)
  const line = { cart_version: 1, dish_id: 'D0001' }
  for (const x of [
    { ...line, action: 'set', quantity: 2 },
    { ...line, action: 'swap', replace_dish_id: 'D0002' },
    { ...line, action: 'remove' },
    { ...line, action: 'replace_cart' },
    { action: 'restrict', block: true },
    { action: 'restrict', limits: { diet: 'veg' } },
  ]) {
    Edit.parse(x)
    expect(edit(x)).toBe(true)
  }
  for (const x of [
    {},
    { ...line, action: 'remove', quantity: 1 },
    { action: 'set', dish_id: 'D0001', quantity: 1 },
    { action: 'restrict', limits: {} },
    { ...line, action: 'swap' },
  ]) {
    expect(Edit.safeParse(x).success).toBe(false)
    expect(edit(x)).toBe(false)
  }
  const place = ajv.compile(snapshot('place_order').outputSchema)
  const extra = {
    result: 'EXTRA_REQUIRED',
    quote: { ...quote, stage: 'EXTRA', requires_extra: true },
  }
  Placement.parse(extra)
  expect(place(extra)).toBe(true)
  for (const bad of [{ ...extra, order }, { ...extra, quote }, { result: 'PLACED' }]) {
    expect(Placement.safeParse(bad).success).toBe(false)
    expect(place(bad)).toBe(false)
  }
})
it('keeps confirmation capabilities out of browser events', () => {
  const { confirmation_id, ...display } = quote
  expect(confirmation_id).toBeTruthy()
  const event = { type: 'quote', turn_id: id, quote: { ...display, display_id: id } }
  ChatEvent.parse(event)
  expect(ChatEvent.safeParse({ ...event, quote: { ...quote, display_id: id } }).success).toBe(false)
  expect(
    OrderEvent.safeParse({ order_id: id, seq: 1, status: 'UNKNOWN', at: quote.expires_at }).success,
  ).toBe(false)
  expect(
    Failure.safeParse({
      request_id: id,
      error: { code: 'INVALID', message: 'Bad input', retryable: false, stack: 'detail' },
    }).success,
  ).toBe(false)
})
