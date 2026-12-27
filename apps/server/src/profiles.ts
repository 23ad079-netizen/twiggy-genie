import type { Connection } from '@twiggy/db/pool'
import {
  Profile,
  KnownAllergen,
  type EvalProfile,
  type HttpRequest,
  toPaise,
  toRupees,
} from '@twiggy/contracts'
import { Problem } from './auth/credentials.ts'
const aliases = new Map([
  ['peanuts', 'peanut'],
  ['tree nuts', 'tree_nut'],
  ['tree nut', 'tree_nut'],
  ['tree_nuts', 'tree_nut'],
  ['eggs', 'egg'],
  ['milk', 'dairy'],
  ['soya', 'soy'],
])
export function restrictions(input: string[]) {
  const tags = [
    ...new Set(
      input.map((value) => {
        const key = value.trim().toLowerCase()
        return aliases.get(key) ?? (KnownAllergen.safeParse(key).success ? key : value)
      }),
    ),
  ]
  return { tags, blocked: tags.some((x) => !KnownAllergen.safeParse(x).success) }
}
type Web = HttpRequest<'POST /api/signup'>['profile']
async function location(c: Connection, p: EvalProfile | Web) {
  const city = (
    await c.query(
      'SELECT city,avg(lat) lat,avg(lng) lng FROM restaurants WHERE lower(city)=lower($1) GROUP BY city',
      [p.city.trim()],
    )
  ).rows[0]
  if ('address' in p) {
    if (!city) throw new Problem(422, 'UNSUPPORTED_CITY')
    return [city.city, p.lat, p.lng, 'PIN', p.address, p.memory_enabled ?? false]
  }
  return [p.city, city?.lat ?? null, city?.lng ?? null, city ? 'CENTROID' : 'UNSERVED', null, false]
}
export async function createProfile(c: Connection, user: string, p: EvalProfile | Web) {
  await c.query(
    'INSERT INTO profiles(user_id,diet,allergens,budget,city,lat,lng,location_source,address,memory_enabled) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
    [user, p.diet, restrictions(p.allergens).tags, toPaise(p.budget), ...(await location(c, p))],
  )
}
export async function readProfile(c: Connection, user: string, lock = false) {
  const p = (
    await c.query(
      `SELECT address,city,diet,allergens,budget,lat,lng,memory_enabled,revision FROM profiles WHERE user_id=$1${lock ? ' FOR UPDATE' : ''}`,
      [user],
    )
  ).rows[0]
  if (!p) throw new Problem(404, 'PROFILE_MISSING')
  return Profile.parse({
    ...p,
    budget: toRupees(Number(p.budget)),
    lat: Number(p.lat),
    lng: Number(p.lng),
    revision: Number(p.revision),
  })
}
export async function updateProfile(
  c: Connection,
  user: string,
  patch: HttpRequest<'PATCH /api/profile'>,
) {
  const old = await readProfile(c, user, true)
  if (old.revision !== patch.revision) throw new Problem(409, 'STALE_PROFILE')
  if (
    Object.keys(patch).length === 1 ||
    (patch.lat === undefined) !== (patch.lng === undefined) ||
    (patch.city !== undefined && patch.city !== old.city && patch.lat === undefined)
  )
    throw new Problem(400, 'INVALID_PATCH')
  const p = Profile.parse({ ...old, ...patch })
  await c.query("SELECT id FROM carts WHERE user_id=$1 AND state='ACTIVE' FOR UPDATE", [user])
  await c.query(
    'UPDATE profiles SET diet=$2,allergens=$3,budget=$4,city=$5,lat=$6,lng=$7,location_source=$8,address=$9,memory_enabled=$10 WHERE user_id=$1',
    [user, p.diet, restrictions(p.allergens).tags, toPaise(p.budget), ...(await location(c, p))],
  )
  await c.query("UPDATE confirmations SET state='VOID' WHERE user_id=$1 AND state='LIVE'", [user])
  return readProfile(c, user)
}
export async function endShopping(
  c: Connection,
  user: string,
  input: HttpRequest<'POST /api/shopping-session/end'>,
) {
  await readProfile(c, user, true)
  const result = await c.query(
    "UPDATE carts SET state='ABANDONED',version=version+1 WHERE user_id=$1 AND id=$2 AND version=$3 AND state='ACTIVE' RETURNING id",
    [user, input.cart_id, input.cart_version],
  )
  if (!result.rows.length) throw new Problem(409, 'STALE_CART')
  await c.query(
    "UPDATE confirmations SET state='VOID' WHERE user_id=$1 AND cart_id=$2 AND state='LIVE'",
    [user, input.cart_id],
  )
}
