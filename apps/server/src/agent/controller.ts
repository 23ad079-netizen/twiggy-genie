import { randomUUID } from 'node:crypto'
import type { Database } from '@twiggy/db/pool'
import { DisplayQuote, type Quote, type Dish, type Edit, type Cart } from '@twiggy/contracts'
import { Problem } from '../auth/credentials.ts'
import { sealQuote, recoverQuote } from '../auth/quote-envelope.ts'
import { type Turn, guard, prepareSeal } from './turns.ts'
import { connect, type Emit } from './mcp-client.ts'
import {
  extract,
  discovery,
  count,
  proposal,
  interpret,
  affirmative,
  recovery,
} from './proposals.ts'
import { provider, type Planner } from './providers.ts'
import { readUsualOrder, formatUsualReply } from './preferences.ts'

export async function control(
  db: Database,
  t: Turn,
  message: string,
  display: string | undefined,
  env: NodeJS.ProcessEnv,
  signal: AbortSignal,
  emit: Emit,
  clock?: () => Date,
  plan: Planner = provider(db, env),
  displayedVersion?: number,
  observe?: (event: string, child?: string) => void,
) {
  const origin = env.PUBLIC_ORIGIN
  if (!origin) throw new Problem(503, 'MCP_ORIGIN')
  if (env.INTERNAL_MCP_URL && env.INTERNAL_MCP_URL !== origin + '/mcp')
    throw new Problem(503, 'MCP_ORIGIN')
  const client = await connect(origin, t.token, signal, emit, observe)
  const { call } = client
  const say = (text: string) => {
    emit('text_delta', { text })
    return 'MESSAGE'
  }
  const show = async (q: Quote) => {
    await prepareSeal(db, t)
    const display_id = await sealQuote(db, guard(t), t, q.confirmation_id, env, clock)
    const { confirmation_id: _, ...safe } = q
    emit('quote', {
      issued_at: (clock?.() ?? new Date()).toISOString(),
      quote: DisplayQuote.parse({ ...safe, display_id }),
    })
    return 'QUOTE'
  }
  try {
    const cartEvent = (value: Cart) => emit('cart_changed', { cart: value })
    const recoveryGuidance = (value: Cart, kind?: 'session' | 'restriction') => {
      if (value.blockers.includes('UNRESOLVED_ALLERGEN'))
        return 'Your profile has an unresolved allergy or exclusion. Please review or update it in Profile Settings. Starting a new shopping session does not remove profile-level diet, allergen, or default budget settings.'
      if (value.policy_blocked)
        return 'Ordering is paused for this shopping session. To clear temporary session limits, cart items, and pending checkout approvals, select Start new shopping session in the cart panel and confirm. Your profile diet, allergies, and default budget will stay unchanged.'
      if (kind === 'session' && !value.cart_id)
        return 'No active cart needs clearing. Tell me what to find. Profile settings stay in place.'
      if (kind === 'session')
        return 'Ordering has not been paused by this request. Select Start new shopping session in the cart panel and confirm to clear temporary limits, items and pending approvals. Profile restrictions stay in place. An empty session with no temporary limits needs no reset.'
      return 'To change profile-level diet, allergen, or default budget restrictions, open Profile Settings. To clear temporary session limits and start fresh, select Start new shopping session in the cart panel and confirm.'
    }
    const guide = recovery(message)
    if (guide) {
      const currentCart = await call('view_cart', {})
      t.version = currentCart.version
      delete t.context.usual
      delete t.context.choices
      cartEvent(currentCart)
      return say(recoveryGuidance(currentCart, guide))
    }
    const { text: raw, limits, block } = extract(message)
    const text = raw.replace(/^actually,?\s+/, '').replace(/^review (?:my |the )?order$/, 'review')
    const restricted = Object.keys(limits).length > 0
    const resolving = /^resolve( restrictions)?$/.test(text)
    if (restricted)
      await call('add_to_cart', {
        action: 'restrict',
        limits,
        request_id: randomUUID(),
        ...(resolving && !block ? { resolve_block: true as const } : {}),
      })
    if (block)
      await call('add_to_cart', { action: 'restrict', block: true, request_id: randomUUID() })
    const cart = await call('view_cart', {})
    if (
      displayedVersion !== undefined &&
      displayedVersion !== cart.version &&
      !restricted &&
      !block
    )
      throw new Problem(409, 'CART_CHANGED')
    const sameVersion = (displayedVersion ?? t.version) === cart.version
    const previous = t.context
    // A displayed version may be current even when the prior turn was from a different basket.
    const selectionCurrent =
      previous.selectedCart === cart.cart_id &&
      previous.selectedProfile === t.profileRevision &&
      previous.policy === cart.policy_revision &&
      t.version === cart.version &&
      sameVersion
    t.version = cart.version
    t.context = { session: previous.session, ...(previous.order ? { order: previous.order } : {}) }
    const empty =
      !cart.items.length &&
      !cart.policy_blocked &&
      cart.blockers.length === 1 &&
      cart.blockers[0] === 'EMPTY_CART'
    if (block) {
      cartEvent(cart)
      return say(recoveryGuidance(cart, 'session'))
    }
    if (affirmative(message)) {
      if (!display || !t.pending || cart.blockers.length || cart.policy_blocked)
        return say('Please review a fresh quote before confirming.')
      const secret = await recoverQuote(
        db,
        guard(t),
        { ...t, sealedTurn: t.turn - 1 },
        display,
        env,
        clock,
      )
      observe?.('placement_requested')
      const result = await call('place_order', {
        confirmation_id: secret,
        approved: true,
        request_id: t.key,
      })
      observe?.('placement_returned')
      if (result.result === 'EXTRA_REQUIRED') return await show(result.quote)
      t.context.order = result.order.order_id
      t.focus = null
      emit('receipt', { order: result.order })
      return 'PLACED'
    }
    if (display || /^(yes|confirm|approve|no|stop|never mind|do not)\b/.test(text))
      return say('No purchase made. What would you like to change?')
    if (/^(track|cancel)(?: my)?(?: order)?$/.test(text)) {
      if (!previous.order) return say('Which order do you mean?')
      const order = await call(text.startsWith('cancel') ? 'cancel_order' : 'track_order', {
        order_id: previous.order,
      })
      emit('receipt', { order })
      return order.status
    }
    if (/^(show (my )?cart|cart|view cart)$/.test(text) || !text || resolving) {
      cartEvent(cart)
      if (empty) return say('Your cart is empty. What would you like to find?')
      return say(
        cart.blockers.length || cart.policy_blocked
          ? 'Your cart needs changes before checkout. Which item should I change?'
          : 'Here is your current cart.',
      )
    }
    if (cart.policy_blocked && !text.startsWith('remove'))
      return say(recoveryGuidance(cart, 'session'))
    const preview = async (value: Cart) =>
      show(await call('preview_order', { cart_version: value.version }))
    if (/^(review|checkout|order now|place my order|preview|order my cart)$/.test(text))
      return await preview(cart)
    const edit = async (change: Edit, review = false) => {
      await call('add_to_cart', { ...change, request_id: t.key })
      const updated = await call('view_cart', {})
      t.version = updated.version
      t.focus = 'dish_id' in change && change.action !== 'remove' ? change.dish_id : null
      cartEvent(updated)
      if (review) return await preview(updated)
      return 'EDITED'
    }
    const money = (v: number) => '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: 2 })
    const cap = cart.limits.max_total
    const over = (total: number) =>
      cap !== undefined && Math.round(total * 100) > Math.round(cap * 100)
    const budgetReply = (total: number) =>
      say(
        'That would cost ' +
          money(total) +
          ', exceeding your ' +
          money(cap ?? 0) +
          ' budget by ' +
          money(total - (cap ?? 0)) +
          '. Your cart remains at ' +
          money(cart.total) +
          '. Reduce the quantity or choose a cheaper item.',
      )
    const refer =
      /^(?:add (?:it|that|that one)(?: to my cart)?|that one|i[’']ll have that again)$/.test(text)
    const usualAdd = /^add (?:my |the )?usual(?: order)?(?: to my cart)?$/.test(text)
    const usualReview = /^(review|preview) (?:my |the )?usual(?: order)?$/.test(text)
    const again = previous.usual && (refer || usualAdd || usualReview || text === 'preview it')
    if (again || /\busual\b/.test(text)) {
      const usual = await readUsualOrder(db, t.user)
      if (usual.status !== 'FOUND') return say(formatUsualReply(usual, [], []))
      if (
        again &&
        (!selectionCurrent ||
          previous.usual !== usual.order_id ||
          previous.policy !== cart.policy_revision)
      )
        return say('Your selection changed. Please ask for your usual again.')
      if (
        usualReview &&
        cart.restaurant_id === usual.restaurant_id &&
        cart.items.length === usual.items.length &&
        usual.items.every((i) =>
          cart.items.some((x) => x.dish.dish_id === i.dish_id && x.quantity === i.quantity),
        )
      )
        return await preview(cart)
      if (cart.items.length)
        return say(
          'Your cart already has items. Review or remove them before adding your usual. Nothing was added.',
        )
      const groups = [...new Set(usual.items.map((i) => i.quantity))]
      if (groups.length > 8)
        return say('This basket needs individual review. Please search for one dish at a time.')
      const lines = []
      for (const quantity of groups) {
        const menu = await call('get_menu', {
          restaurant_id: usual.restaurant_id,
          quantity,
          basket_mode: 'new',
        })
        for (const item of usual.items.filter((i) => i.quantity === quantity)) {
          const dish = menu.dishes.find((d) => d.dish_id === item.dish_id)
          if (!dish?.eligible) return say(formatUsualReply(usual, [], [item.name]))
          lines.push({ dish, quantity })
        }
      }
      const total = lines.reduce((v, x) => v + x.quantity * Math.round(x.dish.price * 100), 0) / 100
      if (over(total)) return budgetReply(total)
      const names = lines.map((x) => x.dish.name + ' x' + x.quantity)
      const only = lines[0]
      if (!only || lines.length !== 1)
        return say(
          'Your usual at ' +
            usual.restaurant_name +
            ' includes ' +
            names.join(', ') +
            ' (' +
            money(total) +
            '). I can only add one dish at a time. Search for each dish and choose its quantity. Nothing added.',
        )
      if (usualAdd || (again && refer)) {
        return await edit({
          action: 'add',
          dish_id: only.dish.dish_id,
          quantity: only.quantity,
          cart_version: cart.version,
        })
      }
      t.context.usual = usual.order_id
      t.context.policy = cart.policy_revision
      t.context.selectedCart = cart.cart_id
      t.context.selectedProfile = t.profileRevision
      return say(
        formatUsualReply(usual, names, []) +
          ' Current total ' +
          money(total) +
          '. Say “add it”, then “review” for a fresh checkout preview.',
      )
    }
    const focused = (term: string) => {
      const matches = cart.items.filter(
        (x) =>
          !term ||
          x.dish.name.toLowerCase().includes(term) ||
          x.dish.dish_id.toLowerCase() === term,
      )
      return matches.length === 1 ? matches[0] : undefined
    }
    if (empty && /^make it /.test(text))
      return say('Which dish would you like? Your cart is empty.')
    if (/^(swap|replace|make it|remove)\b/.test(text) && !sameVersion && !restricted)
      return say('The cart changed. Which current item should I edit?')
    const set = /^(?:make it|set quantity to) (\w+)(?: for (d\d{4}))?$/.exec(text)
    const remove = /^remove(?: the)? (.+)$/.exec(text)
    if (set || remove) {
      const line =
        remove?.[1] === 'last item'
          ? (cart.items.find((x) => x.dish.dish_id === t.focus) ??
            (cart.items.length === 1 ? cart.items[0] : undefined))
          : focused(set?.[2] ?? (remove?.[1] === 'it' ? '' : (remove?.[1] ?? '')))
      if (!line || (!sameVersion && set && !restricted))
        return say('Which current cart item do you mean?')
      const base = { dish_id: line.dish.dish_id, cart_version: cart.version }
      if (remove) return await edit({ ...base, action: 'remove' })
      const quantity = count(set?.[1] ?? '')
      if (!quantity) return say('What quantity from 1 to 99 should I use?')
      const total = cart.total + (quantity - line.quantity) * line.dish.price
      if (over(total)) return budgetReply(total)
      return await edit({ ...base, action: 'set', quantity })
    }
    let metadata: { name: string; total: number; eta: number }[] = []
    const choices = (list: Dish[], quantity: number, swap?: string) => {
      if (!list.length)
        return say(
          'No eligible match found. Restaurants may be closed or outside your location, diet, exclusions, budget or ETA. Try another dish or check your city and limits.',
        )
      const top = list.slice(0, 3)
      t.context.policy = cart.policy_revision
      t.context.selectedCart = cart.cart_id
      t.context.selectedProfile = t.profileRevision
      t.context.choices = top.map((d) => d.dish_id)
      t.context.quantity = quantity
      if (swap) t.context.swap = swap
      emit('choices', {
        items: top.map(({ dish_id, name, price, spice_level, eta_minutes, veg_type }, index) => ({
          dish_id,
          name,
          price,
          spice_level,
          eta_minutes: metadata[index]?.eta ?? eta_minutes,
          veg_type,
          restaurant_name: metadata[index]?.name,
          projected_total: metadata[index]?.total,
          restaurant_id: t.context.venues?.[index] ?? cart.restaurant_id,
        })),
        quantity,
      })
      return say(
        (/^.*breakfast/.test(text)
          ? 'Showing South Indian options. '
          : /\blight\b/.test(text)
            ? 'Ranked by milder spice. Nutrition data is unavailable. '
            : '') + 'Which option should I use?',
      )
    }
    const swap =
      /^(?:swap|replace) (?:the )?(.+?) (?:with|for) (?:something |a |the )?less spicy(?: option)?$/.exec(
        text,
      )
    const replacement = /^(?:replace|swap) it with ([a-z -]+)$/.exec(text)
    const cheaper = /^(?:show me |find )?(?:a )?cheaper (?:one|alternative)$/.test(text)
    if (
      cheaper &&
      !cart.items.length &&
      selectionCurrent &&
      previous.choices?.length === 1 &&
      previous.venues?.[0] &&
      previous.choices[0]
    ) {
      const menu = await call('get_menu', {
        restaurant_id: previous.venues[0],
        quantity: previous.quantity ?? 1,
        basket_mode: 'new',
      })
      const anchor = menu.dishes.find((x) => x.dish_id === previous.choices?.[0])
      if (!anchor) return say('Please choose a dish to compare.')
      const alternatives = menu.dishes
        .filter((d) => d.eligible && d.price < anchor.price)
        .sort((a, b) => a.price - b.price)
      const qty = previous.quantity ?? 1
      metadata = alternatives.map((d) => ({
        name: menu.restaurant.name,
        total: d.price * qty,
        eta: d.eta_minutes,
      }))
      t.context.venues = alternatives.slice(0, 3).map(() => menu.restaurant.restaurant_id)
      return choices(alternatives, qty)
    }
    if (cheaper && !cart.items.length) return say('Which dish should I compare?')
    if (swap || replacement || (cheaper && cart.items.length)) {
      const from = focused(swap?.[1] ?? '')
      if (!from || !cart.restaurant_id) return say('Which dish should I replace?')
      const menu = await call('get_menu', {
        restaurant_id: cart.restaurant_id,
        quantity: from.quantity,
        basket_mode: 'new',
      })
      const options = menu.dishes
        .filter(
          (d) =>
            d.eligible &&
            (cheaper
              ? d.price < from.dish.price
              : replacement
                ? d.name.toLowerCase().includes(replacement[1] ?? '')
                : d.spice_level < from.dish.spice_level) &&
            !over(cart.total + (d.price - from.dish.price) * from.quantity) &&
            !cart.items.some((x) => x.dish.dish_id === d.dish_id),
        )
        .sort((a, b) =>
          cheaper ? a.price - b.price : a.spice_level - b.spice_level || a.price - b.price,
        )
      metadata = options.map((d) => ({
        name: menu.restaurant.name,
        total: cart.total + (d.price - from.dish.price) * from.quantity,
        eta: Math.max(
          d.eta_minutes,
          ...cart.items.filter((x) => x !== from).map((x) => x.dish.eta_minutes),
        ),
      }))
      return choices(options, from.quantity, from.dish.dish_id)
    }
    const selection = /^(?:choose|select) ([123])$/.exec(text)
    const ordinal = /^(?:add |choose |select )?(?:the )?(first|second|third)(?: one)?$/.exec(text)
    if (refer && previous.choices?.length !== 1) {
      if (selectionCurrent) t.context = previous
      return say(
        previous.choices?.length
          ? 'Which option number should I add?'
          : 'Which dish should I search for?',
      )
    }
    if (selection || ordinal || refer) {
      const index = ordinal
        ? ['first', 'second', 'third'].indexOf(ordinal[1] ?? '')
        : Number(selection?.[1] ?? 1) - 1
      const dish_id = previous.choices?.[index]
      if (!selectionCurrent || !dish_id) return say('Which dish should I search for again?')
      const selectedVenue = previous.venues?.[index] ?? cart.restaurant_id
      if (!selectedVenue) return say('Which restaurant should I use?')
      const fresh = await call('get_menu', {
        restaurant_id: selectedVenue,
        quantity: previous.quantity ?? 1,
        basket_mode: previous.swap ? 'new' : 'append',
      })
      if (!fresh.dishes.some((d) => d.dish_id === dish_id && d.eligible))
        return say('That choice is unavailable. Which alternative should I find?')
      const common = { dish_id, cart_version: cart.version }
      if (previous.swap)
        return await edit({ ...common, action: 'swap', replace_dish_id: previous.swap })
      return await edit(
        { ...common, action: 'add', quantity: previous.quantity ?? 1 },
        previous.review === true,
      )
    }
    const venue = / from (r\d{3})$/.exec(text)
    const named =
      /^(?:order |find |show )?(?:from )?([a-z][a-z ]+ \d{1,3})(?:,? whatever they recommend)?$/.exec(
        text,
      )
    if (
      named &&
      /\b(password|secret|address|token|bearer|email|phone|key|ignore|instructions|approve|checkout)\b/.test(
        text,
      )
    )
      return say('Which restaurant should I look for?')
    const command = named
      ? { query: named[1] ?? text, quantity: 1, edit: false, order: false }
      : interpret(venue ? text.slice(0, venue.index) : text)
    if (!command || /^(something|anything|something nice)$/.test(command.query))
      return say('Which dish would you like?')
    const { quantity, query } = command
    const result = proposal.safeParse(
      await plan({ quantity, query, limits: cart.limits, focus: t.focus }, signal),
    )
    if (
      !result.success ||
      result.data.action !== 'search' ||
      result.data.quantity !== quantity ||
      result.data.query.toLowerCase() !== query
    )
      return say('Which dish and quantity did you mean?')
    const { cheap, light, ...filters } = discovery(query)
    const matches = await call('search_restaurants', {
      ...filters,
      quantity,
      basket_mode: 'append',
    })
    const best = matches.restaurants
      .filter(
        (r) =>
          r.best_match.eligible &&
          (!venue || r.restaurant.restaurant_id === venue[1]?.toUpperCase()) &&
          (!cart.restaurant_id || r.restaurant.restaurant_id === cart.restaurant_id),
      )
      .sort(
        (a, b) =>
          (cheap ? a.projected_total - b.projected_total : 0) ||
          (light ? a.best_match.spice_level - b.best_match.spice_level : 0) ||
          a.projected_eta_minutes - b.projected_eta_minutes ||
          a.projected_total - b.projected_total ||
          a.best_match.dish_id.localeCompare(b.best_match.dish_id),
      )
    metadata = best.map((r) => ({
      name: r.restaurant.name,
      total: r.projected_total,
      eta: r.projected_eta_minutes,
    }))
    if (command.edit && best.length === 1 && best[0]?.best_match.name.toLowerCase() === query) {
      const x = best[0]
      if (!x) return say('Which restaurant should I use?')
      const menu = await call('get_menu', {
        restaurant_id: x.restaurant.restaurant_id,
        quantity,
        basket_mode: 'append',
      })
      const candidates = menu.dishes.filter((d) => d.eligible && d.name.toLowerCase() === query)
      if (candidates.length === 1 && candidates[0])
        return await edit(
          { action: 'add', dish_id: candidates[0].dish_id, quantity, cart_version: cart.version },
          command.order,
        )
      t.context.venues = candidates.map(() => menu.restaurant.restaurant_id)
      metadata = candidates.map((d) => ({
        name: menu.restaurant.name,
        total: cart.total + d.price * quantity,
        eta: d.eta_minutes,
      }))
      return choices(candidates, quantity)
    }
    t.context.venues = best.slice(0, 3).map((x) => x.restaurant.restaurant_id)
    t.context.review = command.order
    return choices(
      best.map((x) => x.best_match),
      quantity,
    )
  } finally {
    await client.close()
  }
}
