export type Point = { lat: number; lng: number }
function valid(p: Point | null): p is Point {
  return (
    !!p &&
    Number.isFinite(p.lat) &&
    Math.abs(p.lat) <= 90 &&
    Number.isFinite(p.lng) &&
    Math.abs(p.lng) <= 180
  )
}
export function distance(a: Point | null, b: Point | null) {
  if (!valid(a) || !valid(b)) return null
  const rad = Math.PI / 180
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lng - b.lng) * rad) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, h)))
}
export function travel(a: Point | null, b: Point | null) {
  const km = distance(a, b)
  return km === null ? null : Math.ceil((km * 60) / 20)
}
