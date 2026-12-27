import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { drizzle } from 'drizzle-orm/node-postgres'
import { z } from 'zod'
import { type Connection, type Database, transaction, databaseTime } from './pool.ts'
import { restaurants, dishes, seed_runs } from './schema.ts'
import {
  RestaurantId,
  DishId,
  Text,
  KnownAllergen,
  Rating,
  Spice,
  toPaise,
} from '@twiggy/contracts'

const digest = (input: Buffer | string) => createHash('sha256').update(input).digest('hex')
const root = new URL(import.meta.url.endsWith('.js') ? '../../../' : '../../', import.meta.url)
const read = (name: string) => readFileSync(new URL(name, root))
const pins: Record<string, string> = JSON.parse(read('reports/phase-1b-baseline.json').toString())
export const hours = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$/)
  .refine((v) => v.slice(0, 5) !== v.slice(6))
const restaurant = z.strictObject({
  id: RestaurantId,
  name: Text,
  city: Text,
  cuisine: z.enum([
    'Biryani',
    'Chinese',
    'South Indian',
    'North Indian',
    'Seafood',
    'Street Food',
    'Healthy',
    'Desserts',
  ]),
  description: Text,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  rating: Rating,
  open_hours: hours,
  is_open: z.boolean(),
  price_band: z.int().min(1).max(4),
})
const dish = z
  .strictObject({
    id: DishId,
    restaurant_id: RestaurantId,
    name: Text,
    veg_type: z.enum(['veg', 'egg', 'nonveg']),
    jain_friendly: z.boolean(),
    spice_level: Spice,
    allergens: z.array(KnownAllergen).refine((a) => new Set(a).size === a.length),
    price: z.int().positive(),
    prep_minutes: z.int().positive(),
    rating: Rating,
  })
  .refine((d) => !d.jain_friendly || d.veg_type === 'veg')

export function csvCell(value: unknown, key: string) {
  const s = Array.isArray(value)
    ? value.join(';')
    : typeof value === 'boolean'
      ? value
        ? 'True'
        : 'False'
      : typeof value === 'number' && key === 'rating'
        ? value.toFixed(1)
        : String(value)
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}
function compare(rows: Record<string, unknown>[], csv: string) {
  const keys = Object.keys(rows[0] ?? {})
  const encoded = [
    keys.join(','),
    ...rows.map((row) => keys.map((k) => csvCell(row[k], k)).join(',')),
  ].join('\n')
  if (encoded !== csv.replaceAll('\r\n', '\n').replace(/\n$/, '')) throw Error('CSV mismatch')
}
export function stage(load = read) {
  const hash = createHash('sha256')
  function get(name: string) {
    const data = load(name)
    if (digest(data) !== pins[name]) throw Error(`Dataset drift: ${name}`)
    hash.update(data)
    return new TextDecoder('utf8', { fatal: true }).decode(data)
  }
  const parents = restaurant
    .array()
    .length(120)
    .parse(JSON.parse(get('restaurants.json')))
  const items = dish
    .array()
    .length(3000)
    .parse(JSON.parse(get('dishes.json')))
  compare(parents, get('restaurants.csv'))
  compare(items, get('dishes.csv'))
  const counts = new Map<string, number>()
  const places = parents.map(({ description, open_hours, lat, lng, rating, ...r }, i) => {
    assert.equal(r.id, `R${String(i + 1).padStart(3, '0')}`)
    counts.set(r.id, 0)
    return {
      ...r,
      description_raw: description,
      lat: lat.toFixed(6),
      lng: lng.toFixed(6),
      rating: rating.toFixed(1),
      opens: `${open_hours.slice(0, 5)}:00`,
      closes: `${open_hours.slice(6)}:00`,
      fee: 0,
    }
  })
  const menu = items.map(({ price, rating, ...d }, i) => {
    assert.equal(d.id, `D${String(i + 1).padStart(4, '0')}`)
    const n = counts.get(d.restaurant_id)
    assert(n !== undefined)
    counts.set(d.restaurant_id, n + 1)
    return { ...d, rating: rating.toFixed(1), price: toPaise(price), available: true }
  })
  for (const count of counts.values()) assert.equal(count, 25)
  return { places, menu, source_digest: hash.digest('hex') }
}

export async function seed(pool: Database, progress: (step: string) => void = () => {}) {
  progress('stage')
  const data = stage()
  progress('begin')
  return transaction(pool, c => seedInTransaction(c, data, progress))
}

type Staged = ReturnType<typeof stage>
type Progress = (step: string) => void

export async function seedInTransaction(
  c: Connection, data: Staged, progress: Progress, mode: 'normal' | 'verify-existing' = 'normal',
) {
  const { places, menu, source_digest } = data
  if (mode === 'verify-existing') {
    assert.equal((await c.query('SHOW transaction_read_only')).rows[0]?.transaction_read_only, 'on')
  } else {
    progress('lock')
    await c.query('LOCK TABLE seed_runs,restaurants,dishes IN SHARE ROW EXCLUSIVE MODE')
  }
  const db = drizzle(c)
  progress('read-history')
  const runs = await db.select().from(seed_runs)
  const counts = { restaurants: places.length, dishes: menu.length }
  if (!runs.length) {
    assert.equal(mode, 'normal')
    progress('insert-restaurants')
    await db.insert(restaurants).values(places)
    for (let i = 0; i < menu.length; i += 250) {
      progress('insert-dishes-' + (1 + i / 250))
      await db.insert(dishes).values(menu.slice(i, i + 250))
    }
    progress('insert-history')
    await db
      .insert(seed_runs)
      .values({ source_digest, counts, imported_at: await databaseTime(c) })
  } else {
    assert.equal(runs.length, 1)
    assert.equal(runs[0]?.source_digest, source_digest)
    assert.deepEqual(runs[0]?.counts, counts)
  }
  await verifyCatalogue(c, data, progress)
  progress('commit')
  return { status: runs.length ? 'unchanged' : 'imported', source_digest, ...counts }
}

export async function verifyCatalogue(c: Connection, data: Staged, progress: Progress) {
  const { places, menu } = data
  const db = drizzle(c)
  progress('read-restaurants')
  const actualPlaces = await db.select().from(restaurants).orderBy(restaurants.id)
  progress('read-dishes')
  const actualMenu = await db.select().from(dishes).orderBy(dishes.id)
  function match(
    rows: { created_at: Date; updated_at: Date; revision: bigint }[],
    expected: object[],
  ) {
    assert.equal(rows.length, expected.length)
    for (const [i, { created_at, updated_at, revision, ...fields }] of rows.entries()) {
      assert(created_at && updated_at)
      assert.equal(revision, 0n)
      assert.deepEqual(fields, expected[i])
    }
  }
  progress('compare-restaurants')
  match(actualPlaces, places)
  progress('compare-dishes')
  match(actualMenu, menu)
}
