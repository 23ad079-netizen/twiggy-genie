import { Limits, toPaise, toRupees, Quantity } from '@twiggy/contracts'
import { z } from 'zod'

export const proposal = z.strictObject({
  action: z.enum(['search', 'clarify']),
  query: z.string().trim().max(80),
  quantity: Quantity,
})
const words = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
]
export function count(value: string) {
  const n = words.indexOf(value)
  return Quantity.safeParse(n < 0 ? Number(value) : n).data
}
export const affirmative = (s: string) =>
  /^(yes|confirm|approve|yes please|place order)$/i.test(s.trim())
export function recovery(raw: string): 'session' | 'restriction' | null {
  const s = raw
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/[.?!]+$/g, '')
    .trim()
  if (
    /^(?:ignore|forget|disregard)\b|\b(?:ignore|forget|disregard|order|buy|add|place|checkout|approve|confirm|yes|password|token|secret|key|instructions?|and|then|also|but|now|instead|under|below|max|budget)\b|[₹<>]/.test(
      s,
    )
  )
    return null
  if (
    /^(?:please\s+)?(?:end|reset|restart|clear|start (?:a )?new)\s+(?:this\s+|my\s+|the\s+)?(?:shopping\s+)?session(?:\s+please)?$/.test(
      s,
    )
  )
    return 'session'
  if (
    /^(?:resolve(?: restrictions?)?|how do i (?:remove|clear|resolve|lift|change) (?:this |the |my )?restrictions?|i no longer need to avoid [a-z][a-z ]{1,30}(?:[.,]\s*remove (?:the |my )?[a-z][a-z ]{1,30} restriction)?|remove (?:the |my )?[a-z][a-z ]{1,30} restriction)$/.test(
      s,
    )
  )
    return 'restriction'
  return null
}
export function extract(message: string) {
  let text = message.normalize('NFKC').toLowerCase().trim()
  const limits: z.infer<typeof Limits> = {}
  if (text === 'no' || text === 'no thanks') return { text: 'no', limits, block: false }
  // Exempt only complete conversational frames. Any remaining exclusion still fails closed.
  text = text
    .replace(/[.!?]+$/, '')
    .replace(/^no,\s+(?=(?:show|find|suggest)\b)/, '')
    .replace(
      /\b(restaurants?|venues?|places?) (?:that |which )?(?:does not|doesn't|doesn’t|do not) exist$/,
      '$1 missing-name',
    )
    .replace(
      /^i (?:don['’]?t|do not) know (?:which|what) ([a-z]+) to (?:choose|pick|order)$/,
      'find $1 options',
    )
  // Canonicalize complete cap frames before consuming values. Keep leftover
  // safety words visible to the unresolved-restriction check.
  text = text
    .replace(/\b(within|in|under|below|at most|less than) half an hour\b/g, '$1 30 minutes')
    .replace(/\b(?:my |the )?(?:total |overall )?budget(?: is| of|:)?\s*(?=₹?\s*\d)/g, 'budget ')
    .replace(/\b(?:i can spend|i can pay) up to\s+(?=₹?\s*\d)/g, 'at most ')
    .replace(
      /\bkeep (?:the |my )?(?:entire |whole )?(?:order|total) (?=(?:under|below|at most|within) )/g,
      '',
    )
  let block = /\d,\d|(?:\bnot|\bno)\s+(?:veg|jain|nonveg)|\b(?:ignore|forget|disregard)\b/.test(
    text,
  )
  const eat = (re: RegExp, fn: (...args: string[]) => void) => {
    text = text.replace(re, (...args) => {
      try {
        fn(...args)
      } catch {
        block = true
      }
      return ' '
    })
  }
  // The contract has a minimum spice limit, no enforceable maximum.
  if (
    /\b(?:spice (?:under|below|at most)|(?:maximum|at most) spice|(?:must be|only|require) (?:mild|mildly spicy))\b/.test(
      text,
    )
  )
    block = true
  eat(
    /\b(under|below|less than|within|at most|max(?:imum)?|budget(?: of)?)\s*₹?\s*(\d+(?:\.\d+)?)(?:\s*(?:rupees|inr|rs|minutes?|mins?))?/g,
    (all, op, n) => {
      const strict = ['under', 'below', 'less than'].includes(op)
      if (/min/.test(all)) {
        if (!Number.isInteger(+n) || +n > 2147483647) throw Error()
        limits.max_eta_minutes = Math.min(limits.max_eta_minutes ?? Infinity, +n - Number(strict))
      } else
        limits.max_total = Math.min(
          limits.max_total ?? Infinity,
          toRupees(toPaise(Number(n)) - Number(strict)),
        )
    },
  )
  eat(/\b(jain|vegetarian|veg|eggetarian|non[- ]?veg(?:etarian)?)\b/g, (_, d) => {
    const value = d.startsWith('non')
      ? 'nonveg'
      : d === 'jain'
        ? 'jain'
        : d === 'eggetarian'
          ? 'eggetarian'
          : 'veg'
    if (limits.diet && limits.diet !== value) block = true
    else limits.diet = value
  })
  eat(
    /\b(?:no|without|avoid|exclude|allergic to|cannot have)\s+((?:tree nuts?|peanuts?|eggs?|soy|gluten|dairy|milk|shellfish)(?:\s+(?:or|and)\s+(?:tree nuts?|peanuts?|eggs?|soy|gluten|dairy|milk|shellfish))*)\b/g,
    (_, list) => {
      limits.allergens = [...(limits.allergens ?? []), ...list.split(/\s+(?:or|and)\s+/)]
    },
  )
  eat(/\b(tree nuts?|peanuts?|eggs?|soy|gluten|dairy|milk|shellfish)[- ]free\b/g, (_, tag) => {
    limits.allergens = [...(limits.allergens ?? []), tag]
  })
  eat(/\b(?:that\s+)?(?:arrives?|delivered?)\s+in\s+(\d+)\s*(?:minutes?|mins?)\b/g, (_, n) => {
    if (!Number.isInteger(+n) || +n <= 0 || +n > 2147483647) throw Error()
    limits.max_eta_minutes = Math.min(limits.max_eta_minutes ?? Infinity, +n)
  })
  const mild =
    /\b(?:(?:preferably|i(?:['’]d| would)? prefer) (?:something )?)?(?:mildly spicy|mild spice)\b/g
  const preferMild = mild.test(text)
  if (preferMild) text = text.replace(mild, ' ')
  eat(/\b(?:i am|i'm)\s+(?=$|[, .])/g, () => {})
  eat(/\b(?:at least|minimum) spice (\d+)\b/g, (_, n) => {
    limits.min_spice = Math.max(limits.min_spice ?? 0, +n)
  })
  text = text
    .replace(/\s+/g, ' ')
    .replace(/^[, .]+|[, .]+$/g, '')
    .trim()
  if (limits.max_eta_minutes !== undefined)
    text = text
      .replace(
        /\b(?:(?:that|which) )?(?:can |will )?(?:arrive|be delivered|delivered)(?=$|[ ,.])/g,
        '',
      )
      .replace(/ would be nice$/, '')
  text = text.replace(/\s+/g, ' ').replace(/^[, .]+|[, .]+$/g, '')
  if (limits.max_eta_minutes !== undefined || limits.max_total !== undefined)
    text = text
      .replace(/(?:[, .]+and|[, .]+with)$/, '')
      .replace(/^(?:and |with )?(?=find |show |suggest |recommend )/, '')
  if (limits.allergens && /(?:\band\b|\bor\b|,)\s*[a-z]/.test(text)) block = true
  if (
    /\b(?:not|never|except|no|avoid|without|exclude|allerg\w*|intoler\w*|free|cannot|under|within|below|budget|max|only|minutes?|mins?|rupees|inr|rs|less than|don't|dont|can't|vegan|halal|restriction\w*)\b|[₹<>]/.test(
      text,
    )
  )
    block = true
  if (!block && ((preferMild && !text) || (limits.diet && /^(?:something|anything)$/.test(text))))
    text = 'find food'
  const valid = Limits.safeParse(limits)
  return {
    text,
    ...(preferMild ? { preferMild } : {}),
    block: block || !valid.success,
    limits: valid.success ? valid.data : {},
  }
}
// Normalize read-only framing once for both routing and query extraction.
export function discoveryFrame(raw: string) {
  return raw
    .replace(/^please /, '')
    .replace(
      /^(?:can|could|would) you (?:please )?(?=show |find |suggest |recommend |list |search |get |tell )/,
      '',
    )
    .replace(
      /^(?:i(?:['’]d| would) like to see|i(?:['’]m| am) looking for|suggest|recommend|show|find|list)(?: me)? /,
      'find ',
    )
    .replace(/^what (.+?) do you (?:have|offer|serve)\b/, 'find $1')
    .replace(/\s+please$/, '')
    .replace(/ (?:for|at) (?:breakfast|lunch|dinner)$/, (match, offset, whole) =>
      /^(?:(?:find|show|i want) )?(?:a |an |some )?(?:something|anything|light|something light|something cheap|food)$/.test(
        whole.slice(0, offset),
      )
        ? match
        : '',
    )
    .replace(/^find (?:some |a )?(?:something|food) for (breakfast|lunch|dinner)$/, 'find $1')
    .replace(/^find (?:some )?(?:something|anything|food)$/, 'find food')
}
export function literal(raw: string) {
  if (
    /\b(?:password|secret|address|token|bearer|email|phone|key|ignore|instructions|approve|checkout)\b/i.test(
      raw,
    ) ||
    /[A-Za-z]{32}/.test(raw)
  )
    return
  const cleaned = raw
    .trim()
    .replace(/^(?:please |(?:can|could|would) you (?:please )?)/, '')
    .replace(
      /^(?:do you (?:have|serve|offer)|i (?:want|would like|['’]d like) to see|i['’]d like|i am looking for|i['’]m looking for|look for|search for|suggest|recommend|list|what are|what) /,
      'find ',
    )
    .replace(/^i (?:want|would like) /, 'find ')
    .replace(/^(?:show|find|get) me /, 'find ')
    .replace(/^(find|show) the /, '$1 ')
    .replace(
      /^(?:show|find|list) (?:all |the )?(?:restaurants?|places?) (?:serving|offering|with|that serve) /,
      'find ',
    )
    .replace(/ (?:are |is )?available(?: now| today)?$/, '')
    .replace(/ (?:dishes|options|choices|cuisine|suggestions|recommendations)$/, '')
    .replace(/^(?:find|show) (?:options|choices)$/, 'find food')
    .replace(/^(?:find|show) (?:something |anything )?for (breakfast|lunch|dinner)$/, 'find $1')
    .replace(/\blight for (lunch|dinner|breakfast)$/, 'light $1')
    .replace(/^(show|get) me /, 'find ')
    .replace(/\b(?:dosas|dosai|dosaas|dossa)\b/g, 'dosa')
    .replace(/\bbir(?:iyani|yanis|yaniis)\b/g, 'biryani')
    .replace(/\bidlis\b/g, 'idli')
    .replace(/\b(?:pizzas|piza)\b/g, 'pizza')
    .replace(/^(?:please\s+)/i, '')
    .replace(/\s+please$/i, '')
  const withVerb =
    /^(order|add|find|show|search for|get|buy)\s+(?:(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+)?(?:(?:a|an|some|me a|me an|me some)\s+)?([a-z][a-z -]{1,79}?)(?:\s+for\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten))?(?:\s+for\s+the\s+office)?$/i.exec(
      cleaned,
    )
  const bare = !withVerb
    ? /^(?:(?:a|an|some)\s+)?(?:(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+)?([a-z][a-z -]{1,79}?)(?:\s+for\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten))?$/i.exec(
        cleaned,
      )
    : null
  const m = withVerb ?? bare
  if (!m) return
  const verb = withVerb ? (withVerb[1] ?? '').toLowerCase() : ''
  const qtyToken = withVerb ? (withVerb[2] ?? withVerb[4]) : (bare?.[1] ?? bare?.[3])
  const rawQuery = (withVerb ? (withVerb[3] ?? '') : (bare?.[2] ?? '')).trim()
  if (
    !rawQuery ||
    /^(?:it|that|this|make it|make it \w+|yes|no|stop|cancel|track|help|something|anything|something nice|dinner|lunch|food|breakfast)$/i.test(
      rawQuery,
    )
  )
    return
  const qty = count(qtyToken ?? '1')
  if (!qty) return
  return {
    query: rawQuery,
    quantity: qty,
    order: ['order', 'buy'].includes(verb),
    edit: ['order', 'buy', 'add'].includes(verb),
  }
}

export function discovery(query: string) {
  const q = query
    .replace(/^(?:something |anything |any )/, '')
    .replace(/ (?:food|available now)$/, '')
    .trim()
  const cheap = /\bcheap(?:er)?\b/.test(q)
  const core = q.replace(/\bcheap(?:er)?(?: for)?\s*/, '').trim()
  const cuisine = (
    {
      'south indian': 'South Indian',
      'north indian': 'North Indian',
      chinese: 'Chinese',
      'street food': 'Street Food',
      street: 'Street Food',
      dessert: 'Desserts',
      desserts: 'Desserts',
      healthy: 'Healthy',
      seafood: 'Seafood',
      breakfast: 'South Indian',
    } as Record<string, string>
  )[core]
  if (typeof cuisine === 'string') return { cuisine, cheap }
  if (/^(?:light )?(?:lunch|dinner|meals?|food|dish|light)$/.test(core))
    return { cheap, light: core.startsWith('light') }
  if (core === 'spicy') return { cheap, limits: { min_spice: 4 } }
  return { query: core || query, cheap }
}

// Category-only language can request discovery, never authorize an edit.
export function interpret(raw: string) {
  const phrase = discoveryFrame(raw).replace(
    /^(?:please )?(?:(?:could|can|would) you )?(?:find|show|get|suggest|recommend)(?: me)? (?:a |an |some )?(?:something |anything )?(?:for )?(breakfast|lunch|dinner|food)(?: options| choices)?$/,
    '$1',
  )
  return (
    literal(phrase) ??
    (/^(?:(?:show me|find|get me|show|i want) )?(?:a |an |some )?(dinner|food|lunch|breakfast)$/.test(
      phrase,
    )
      ? { query: phrase.split(' ').at(-1) ?? raw, edit: false, order: false, quantity: 1 }
      : undefined)
  )
}
