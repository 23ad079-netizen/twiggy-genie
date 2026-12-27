import { readFileSync } from 'node:fs'
import { z } from 'zod'

const id = z.string().regex(/^R\d{3}$/)
const restaurant = z.strictObject({
  id,
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  description: z.string(),
  lat: z.number(),
  lng: z.number(),
  rating: z.number(),
  open_hours: z.string(),
  is_open: z.boolean(),
  price_band: z.int(),
})
const dish = z.strictObject({
  id: z.string().regex(/^D\d{4}$/),
  restaurant_id: id,
  name: z.string(),
  veg_type: z.enum(['veg', 'egg', 'nonveg']),
  jain_friendly: z.boolean(),
  spice_level: z.int().min(0).max(5),
  allergens: z.array(z.string()),
  price: z.int(),
  prep_minutes: z.int(),
  rating: z.number(),
})
const intent = z.strictObject({
  id: z.int(),
  profile: z.strictObject({
    diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']),
    allergens: z.array(z.string()),
    city: z.string(),
    budget: z.number().optional(),
  }),
  text: z.string(),
  expect: z.record(z.string(), z.union([z.boolean(), z.string(), z.number()])),
})
function read(file: string) {
  return readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
}
export function loadFixtures() {
  return {
    restaurants: restaurant.array().parse(JSON.parse(read('restaurants.json'))),
    dishes: dish.array().parse(JSON.parse(read('dishes.json'))),
    intents: intent.array().parse(JSON.parse(read('intents.json'))),
  }
}

// v1 has one record per line. Reject malformed quoting rather than repairing inputs.
export function csvRow(line: string): string[] {
  const cells: string[] = []
  let start = 0
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|$)/y
  while (true) {
    field.lastIndex = start
    const token = field.exec(line)
    if (!token) throw Error('Malformed seed CSV field')
    cells.push(token[1]?.replaceAll('""', '"') ?? token[2] ?? '')
    if (!token[3]) return cells
    start = field.lastIndex
  }
}
export function csvFixture(name: 'restaurants' | 'dishes') {
  const [header, ...rows] = read(`${name}.csv`)
    .replace(/\r?\n$/, '')
    .split(/\r?\n/)
  if (!header) throw Error('Missing header')
  const keys = csvRow(header)
  return rows.map((row) => {
    const values = csvRow(row)
    if (values.length !== keys.length) throw Error('Bad CSV width')
    return Object.fromEntries(keys.map((key, i) => [key, values[i]]))
  })
}
