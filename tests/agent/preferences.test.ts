import { describe, it, expect } from 'vitest'
import { readUsualOrder, formatUsualReply } from '../../apps/server/src/agent/preferences.ts'
import type { Database } from '../../packages/db/pool.ts'

function fakeDb(handlers: (sql: string, params?: unknown[]) => { rows: Record<string, unknown>[] }): Database {
  return {
    totalCount: 0,
    idleCount: 0,
    waitingCount: 0,
    on() {},
    async end() {},
    async connect() {
      return {
        release() {},
        async query(sql: string, params?: unknown[]) {
          if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK' || sql.startsWith('SET LOCAL'))
            return { rows: [] }
          return handlers(sql, params)
        },
      }
    },
  }
}

describe('G2 opt-in preference memory', () => {
  it('returns OPTED_OUT and never queries orders when memory_enabled is false', async () => {
    let queriedOrders = false
    const db = fakeDb((sql) => {
      if (sql.includes('FROM profiles')) return { rows: [{ memory_enabled: false }] }
      if (sql.includes('FROM orders')) {
        queriedOrders = true
        return { rows: [] }
      }
      return { rows: [] }
    })
    const res = await readUsualOrder(db, 'user-a')
    expect(res).toEqual({ status: 'OPTED_OUT' })
    expect(queriedOrders).toBe(false)
    expect(formatUsualReply(res, [], [])).toMatch(/turned off/i)
  })

  it('returns NO_HISTORY when opted in with no DELIVERED order', async () => {
    const db = fakeDb((sql) => {
      if (sql.includes('FROM profiles')) return { rows: [{ memory_enabled: true }] }
      if (sql.includes('FROM orders')) return { rows: [] }
      return { rows: [] }
    })
    const res = await readUsualOrder(db, 'user-a')
    expect(res).toEqual({ status: 'NO_HISTORY' })
    expect(formatUsualReply(res, [], [])).toMatch(/no delivered order/i)
  })

  it('queries strictly by authenticated user_id and DELIVERED status', async () => {
    const seen: { sql: string; params?: unknown[] | undefined }[] = []
    const db = fakeDb((sql, params) => {
      seen.push({ sql, params })
      if (sql.includes('FROM profiles')) return { rows: [{ memory_enabled: true }] }
      if (sql.includes('FROM orders'))
        return {
          rows: [{ id: 'ord-1', restaurant_id: 'R001', restaurant_name: 'Chaat Hub 1' }],
        }
      if (sql.includes('FROM order_items'))
        return { rows: [{ dish_id: 'D0001', name: 'Mysore Masala Dosa', quantity: 2 }] }
      return { rows: [] }
    })
    const res = await readUsualOrder(db, 'user-123')
    expect(res).toEqual({
      status: 'FOUND',
      order_id: 'ord-1',
      restaurant_id: 'R001',
      restaurant_name: 'Chaat Hub 1',
      items: [{ dish_id: 'D0001', name: 'Mysore Masala Dosa', quantity: 2 }],
    })
    const orderQuery = seen.find((q) => q.sql.includes('FROM orders'))
    expect(orderQuery?.params).toEqual(['user-123'])
    expect(orderQuery?.sql).toContain("o.status = 'DELIVERED'")
  })

  it('never overrides current hard restrictions and never auto-places orders', () => {
    const found = {
      status: 'FOUND' as const,
      order_id: 'ord-1',
      restaurant_id: 'R001',
      restaurant_name: 'Chaat Hub 1',
      items: [{ dish_id: 'D0001', name: 'Peanut Chaat', quantity: 1 }],
    }
    const blocked = formatUsualReply(found, [], ['Peanut Chaat'])
    expect(blocked).toMatch(/no longer meets your current/i)
    const allowed = formatUsualReply(found, ['Mysore Masala Dosa x2'], [])
    expect(allowed).toMatch(/no order has been placed/i)
    expect(allowed).toMatch(/add or preview/i)
  })
})
