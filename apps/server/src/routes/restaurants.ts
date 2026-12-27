import type { Request } from 'express'
import { Search, MenuQuery } from '@twiggy/contracts'
import { Problem } from '../auth/credentials.ts'
const invalid = () => new Problem(400, 'INVALID_FILTER')
function parse(req: Request) {
  if (req.originalUrl.length > 8192) throw invalid()
  const fields: Record<string, unknown> = Object.create(null)
  const limits: Record<string, unknown> = Object.create(null)
  const params = new URLSearchParams(req.originalUrl.split('?').slice(1).join('?'))
  for (const [name, value] of params) {
    const key = name.replace(/^limits\[([a-z_]+)\]$/, 'limits.$1')
    const nested = key.startsWith('limits.')
    const target = nested ? limits : fields
    const k = nested ? key.slice(7) : key
    if (
      !k ||
      k === 'limits' ||
      k === '__proto__' ||
      value.includes('\0') ||
      value.includes('\ufffd')
    )
      throw invalid()
    if (nested && k === 'allergens') {
      const values = (limits.allergens ?? []) as string[]
      values.push(value)
      limits.allergens = values
      continue
    }
    if (k in target) throw invalid()
    if (
      ['quantity', 'min_spice', 'max_eta_minutes', 'max_price', 'max_total', 'min_rating'].includes(
        k,
      )
    ) {
      if (!/^\d+(?:\.\d+)?$/.test(value)) throw invalid()
      if ((k === 'max_price' || k === 'max_total') && !/^\d+(?:\.\d{1,2})?$/.test(value))
        throw invalid()
      if (['quantity', 'min_spice', 'max_eta_minutes'].includes(k) && value.includes('.'))
        throw invalid()
      target[k] = Number(value)
    } else if (k === 'veg') {
      if (value !== 'true' && value !== 'false') throw invalid()
      target[k] = value === 'true'
    } else target[k] = value
  }
  if (Object.keys(limits).length) fields.limits = limits
  return fields
}
export function searchInput(req: Request) {
  const parsed = Search.safeParse(parse(req))
  if (!parsed.success) throw invalid()
  return parsed.data
}
export function menuInput(req: Request) {
  const fields = parse(req)
  if ('restaurant_id' in fields) throw invalid()
  const parsed = MenuQuery.safeParse({ ...fields, restaurant_id: req.params.restaurant_id })
  if (!parsed.success) throw invalid()
  return parsed.data
}
