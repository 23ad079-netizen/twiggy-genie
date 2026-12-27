import { describe, expect, it } from 'vitest'
import { groups, conditionalCases } from '../../evals/oracles/groups.ts'
import { csvRow, csvFixture, loadFixtures } from './fixtures.ts'

const data = loadFixtures()
describe('independent seed checks', () => {
  it('preserves exact IDs, counts and relationships', () => {
    expect(data.restaurants.map((x) => x.id)).toEqual(
      Array.from({ length: 120 }, (_, i) => `R${String(i + 1).padStart(3, '0')}`),
    )
    expect(data.dishes.map((x) => x.id)).toEqual(
      Array.from({ length: 3000 }, (_, i) => `D${String(i + 1).padStart(4, '0')}`),
    )
    for (const r of data.restaurants)
      expect(data.dishes.filter((d) => d.restaurant_id === r.id)).toHaveLength(25)
    expect(data.dishes.filter((x) => x.spice_level === 0)).toHaveLength(430)
    expect(
      data.restaurants.filter(
        (x) => x.description !== `${x.cuisine} favourites in ${x.city}, cooked fresh.`,
      ),
    ).toHaveLength(8)
  })
  it.each(['restaurants', 'dishes'] as const)('checks every %s CSV field', (name) => {
    const expected = data[name].map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([key, value]) => [
          key,
          key === 'rating' && typeof value === 'number'
            ? value.toFixed(1)
            : Array.isArray(value)
              ? value.join(';')
              : typeof value === 'boolean'
                ? value
                  ? 'True'
                  : 'False'
                : String(value),
        ]),
      ),
    )
    expect(csvFixture(name)).toEqual(expected)
  })
  it('handles quoted commas, escaped quotes and empty fields', () => {
    expect(csvRow('a,"a,""b""",,')).toEqual(['a', 'a,"b"', '', ''])
    expect(() => csvRow('"unclosed')).toThrow()
  })
  it('maps all 40 unique intent IDs and the unmodified expected objects', () => {
    const ids = Array.from({ length: 40 }, (_, i) => i + 1)
    expect(data.intents.map((x) => x.id)).toEqual(ids)
    expect(groups.flatMap((g) => [...g.ids]).sort((a, b) => a - b)).toEqual(ids)
    expect(new Set(data.intents.map((x) => x.text)).size).toBe(13)
    for (const g of groups)
      for (const id of g.ids) expect(data.intents[id - 1]?.expect).toStrictEqual(g.expect)
    expect([...conditionalCases.keys()]).toEqual([5, 6, 15, 29, 20, 34])
  })
})
