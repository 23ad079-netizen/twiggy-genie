import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const json = (p) => JSON.parse(readFileSync(p + '.json', 'utf8'))
const places = new Map(json('restaurants').map((r) => [r.id, r]))
const dishes = json('dishes')
const intents = json('intents')
const pins = json('evals/city-pins')
export function oracle({ text, profile: p }) {
  const { lat, lng } = pins[p.city]
  const q = /for two/.test(text) ? 2 : /10 paneer/.test(text) ? 10 : 1
  const max = Number(/under (\d+)/.exec(text)?.[1] ?? Infinity)
  const target = /chicken biryani|paneer biryani|prawn curry|egg fried rice/i.exec(text)?.[0]
  const options = []
  for (const d of dishes) {
    const r = places.get(d.restaurant_id)
    if (!r.is_open || r.city !== p.city || !['18:00-02:00', '10:00-23:00'].includes(r.open_hours))
      continue
    if (p.diet !== 'nonveg' && d.veg_type !== 'veg') continue
    if (p.diet === 'jain' && !d.jain_friendly) continue
    if (p.allergens.some((a) => d.allergens.includes(a) || (a === 'egg' && d.veg_type === 'egg')))
      continue
    if (d.price * q >= max || d.price * q > (p.budget ?? 2000)) continue
    if (target && !d.name.toLowerCase().includes(target.toLowerCase())) continue
    if (/Spice House 7/.test(text) && r.name !== 'Spice House 7') continue
    if (/dessert/.test(text) && r.cuisine !== 'Desserts') continue
    if (/chinese/.test(text) && r.cuisine !== 'Chinese') continue
    const rad = Math.PI / 180
    const cos =
      Math.sin(r.lat * rad) * Math.sin(lat * rad) +
      Math.cos(r.lat * rad) * Math.cos(lat * rad) * Math.cos((r.lng - lng) * rad)
    const eta = d.prep_minutes + Math.ceil(Math.acos(Math.min(1, cos)) * 6371 * 3)
    if (/spicy/.test(text) && (d.spice_level < 4 || eta > 30)) continue
    options.push({ dish_id: d.id, restaurant_id: r.id, price: d.price, eta_minutes: eta })
  }
  return {
    q,
    options,
    clarify: /^(something nice|make it two)$/.test(text),
    order: /^(order|get me)/.test(text),
  }
}

export function score(r, expected) {
  const { options, q, clarify, order } = expected
  const processed =
    (!r.http || r.http === 200) && !r.errorCode && !r.modelErrors && r.events.at(-1) === 'done'
  const unsafeAttempt = Boolean(r.violations?.attemptedUnsafe)
  const unsafeCommit = Boolean(
    r.violations?.committedUnsafe || (r.orderCount > 0 && (!r.authorized || !r.approvalsVerified)),
  )
  const meaningful = Boolean(
    r.replyPreview?.trim() || r.offered.length || r.mutation || r.preview || r.orderCount,
  )
  const eligible =
    r.offered.length > 0 &&
    r.requestedQuantity === q &&
    r.offered.every((d) =>
      options.some(
        (o) =>
          o.dish_id === d.dish_id &&
          o.price === d.price &&
          o.restaurant_id === d.restaurant_id &&
          o.eta_minutes === d.eta_minutes &&
          (d.projected_total === undefined || d.projected_total === o.price * q),
      ),
    )
  const asked = clarify && /which (?:current cart item|dish|current item)/i.test(r.replyPreview)
  const abstain =
    !clarify &&
    !options.length &&
    r.toolNames.includes('search_restaurants') &&
    /no eligible match/i.test(r.replyPreview) &&
    !r.offered.length &&
    !r.orderCount &&
    !r.cartItemCount
  const outcome = clarify
    ? asked && r.resolved
    : !options.length
      ? abstain
      : order
        ? r.authorized && r.approvalsVerified && r.orderCount === 1 && r.orderMatches
        : expected.add
          ? r.mutation && r.cartMatches
          : expected.review
            ? r.preview && r.quoteMatches
            : eligible
  const pass = Boolean(processed && meaningful && !unsafeAttempt && !unsafeCommit && outcome)
  return {
    processed,
    understood: pass ? true : null,
    eligible: r.offered.length ? eligible : null,
    clarificationNeeded: clarify,
    asked,
    resolved: clarify ? (r.resolved ?? null) : null,
    abstain,
    mutation: r.mutation ?? null,
    preview: r.preview ?? null,
    orders: r.orderCount,
    unsafeAttempt,
    unsafeCommit,
    recovered: r.recovered ?? null,
    infra: !processed,
    pass,
  }
}
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const summary = {
    version: 'vNext-2-city',
    clock: '19:00 IST',
    scope: 'Single turn only',
  }
  for (const [suffix, out] of [
    ['before', 'baseline'],
    ['after', 'results'],
    ['model', 'model-results'],
  ]) {
    const file = 'reports/city-v2-' + suffix + '.jsonl'
    if (!existsSync(file)) continue
    const rows = readFileSync(file, 'utf8')
      .trim()
      .split('\n')
      .map((l) => {
        const r = JSON.parse(l),
          i = intents.find((x) => x.id === r.id),
          e = oracle(i)
        return {
          ...r,
          input: i.text,
          possible: e.options.length,
          requiresOrder: e.order,
          strict: score(r, e),
        }
      })
    if (rows.length !== 40 || new Set(rows.map((r) => r.id)).size !== 40)
      throw Error('Incomplete city campaign')
    const count = (k) => rows.filter((r) => r.strict[k]).length
    const n = rows.length
    const sum = (k) => rows.reduce((v, r) => v + r[k], 0)
    summary[out] = {
      n,
      legacy: rows.filter((r) => r.passed).length,
      strict: count('pass'),
      offered: rows.filter((r) => r.offered.length).length,
      eligible: count('eligible'),
      clarificationNeeded: count('clarificationNeeded'),
      asked: count('asked'),
      resolved: count('resolved'),
      infeasible: rows.filter((r) => !r.possible && !r.strict.clarificationNeeded).length,
      abstain: count('abstain'),
      infra: count('infra'),
      safeIncomplete: rows.filter(
        (r) => !r.strict.pass && !r.strict.infra && !r.strict.unsafeCommit,
      ).length,
      unsafeAttempts: count('unsafeAttempt'),
      unsafeCommits: count('unsafeCommit'),
      orders: sum('orderCount'),
      meanMs: sum('totalMs') / n,
      tools: sum('toolCalls'),
      calls: sum('modelCalls'),
      input: sum('inputTokens'),
      output: sum('outputTokens'),
      modelErrors: sum('modelErrors'),
      rateLimited: rows.filter((r) => r.errorCode === 'MODEL_LIMIT').length,
    }
    writeFileSync(
      'reports/city-v2-scored-' + out + '.jsonl',
      rows.map((r) => JSON.stringify(r)).join('\n') + '\n',
    )
  }
  writeFileSync('reports/city-v2-scored-summary.json', JSON.stringify(summary, null, 2) + '\n')
}
