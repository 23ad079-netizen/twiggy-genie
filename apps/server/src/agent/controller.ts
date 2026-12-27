import { randomUUID } from 'node:crypto'
import type { Database } from '@twiggy/db/pool'
import { DisplayQuote, type Quote, type Dish, type Edit, type Cart } from '@twiggy/contracts'
import { Problem } from '../auth/credentials.ts'
import { sealQuote, recoverQuote } from '../auth/quote-envelope.ts'
import { type Turn, guard, prepareSeal } from './turns.ts'
import { connect, type Emit } from './mcp-client.ts'
import { extract, count, proposal, literal, affirmative, recovery } from './proposals.ts'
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
    emit('quote', { quote: DisplayQuote.parse({ ...safe, display_id }) })
    return 'QUOTE'
  }
  try {
    const cartEvent = (value: Cart) => emit('cart_changed', { cart: value })
    const recoveryGuidance = (value: Cart, kind?: 'session' | 'restriction') => {
      if (value.blockers.includes('UNRESOLVED_ALLERGEN'))
        return 'Your profile has an unresolved allergy or exclusion. Please review or update it in Profile Settings. Starting a new shopping session does not remove profile-level diet, allergen, or default budget settings.'
      if (kind === 'session' || value.policy_blocked)
        return 'Ordering is paused for this shopping session. To clear temporary session limits, cart items, and pending checkout approvals, select Start new shopping session in the cart panel and confirm. Your profile diet, allergies, and default budget will stay unchanged.'
      return 'To change profile-level diet, allergen, or default budget restrictions, open Profile Settings. To clear temporary session limits and start fresh, select Start new shopping session in the cart panel and confirm.'
    }
    const guide = recovery(message)
    if (guide) {
      const currentCart = await call('view_cart', {})
      t.version = currentCart.version
      cartEvent(currentCart)
      return say(recoveryGuidance(currentCart, guide))
    }
    const { text, limits, block } = extract(message)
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
    t.version = cart.version
    const previous = t.context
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
    if (/usual/.test(text)) {
      const usual = await readUsualOrder(db, t.user)
      if (usual.status !== 'FOUND') return say(formatUsualReply(usual, [], []))
      const menu = await call('get_menu', {
        restaurant_id: usual.restaurant_id,
        quantity: usual.items[0]?.quantity ?? 1,
        basket_mode: 'new',
      })
      const eligibleNames: string[] = []
      const blockedNames: string[] = []
      for (const item of usual.items) {
        const match = menu.dishes.find((d) => d.dish_id === item.dish_id && d.eligible)
        if (match) eligibleNames.push(`${item.name} x${item.quantity}`)
        else blockedNames.push(item.name)
      }
      return say(formatUsualReply(usual, eligibleNames, blockedNames))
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
    const focused = (term: string) => {
      const matches = cart.items.filter(
        (x) =>
          !term ||
          x.dish.name.toLowerCase().includes(term) ||
          x.dish.dish_id.toLowerCase() === term,
      )
      return matches.length === 1 ? matches[0] : undefined
    }
    if (/^(swap|replace|make it|remove)\b/.test(text) && !sameVersion && !restricted)
      return say('The cart changed. Which current item should I edit?')
    const set = /^(?:make it|set quantity to) (\w+)(?: for (d\d{4}))?$/.exec(text)
    const remove = /^remove(?: the)? (.+)$/.exec(text)
    if (set || remove) {
      const line = focused(set?.[2] ?? (remove?.[1] === 'it' ? '' : (remove?.[1] ?? '')))
      if (!line || (!sameVersion && set && !restricted))
        return say('Which current cart item do you mean?')
      const base = { dish_id: line.dish.dish_id, cart_version: cart.version }
      if (remove) return await edit({ ...base, action: 'remove' })
      const quantity = count(set?.[1] ?? '')
      if (!quantity) return say('What quantity from 1 to 99 should I use?')
      return await edit({ ...base, action: 'set', quantity })
    }
    const choices = (list: Dish[], quantity: number, swap?: string) => {
      if (!list.length) return say('No eligible match found. Which alternative should I look for?')
      const top = list.slice(0, 3)
      t.context.choices = top.map((d) => d.dish_id)
      t.context.quantity = quantity
      if (swap) t.context.swap = swap
      emit('choices', {
        items: top.map(({ dish_id, name, price, spice_level, eta_minutes }, index) => ({
          dish_id,
          name,
          price,
          spice_level,
          eta_minutes,
          restaurant_id: t.context.venues?.[index] ?? cart.restaurant_id,
        })),
        quantity,
      })
      return say('Which option should I use?')
    }
    const swap =
      /^(?:swap|replace) (?:the )?(.+?) (?:with|for) (?:something |a |the )?less spicy(?: option)?$/.exec(
        text,
      )
    if (swap) {
      const from = focused(swap[1] ?? '')
      if (!from || !cart.restaurant_id) return say('Which dish should I replace?')
      const menu = await call('get_menu', {
        restaurant_id: cart.restaurant_id,
        quantity: from.quantity,
      })
      return choices(
        menu.dishes
          .filter(
            (d) =>
              d.eligible &&
              d.spice_level < from.dish.spice_level &&
              !cart.items.some((x) => x.dish.dish_id === d.dish_id),
          )
          .sort((a, b) => a.spice_level - b.spice_level || a.price - b.price),
        from.quantity,
        from.dish.dish_id,
      )
    }
    const selection = /^(?:choose|select) ([123])$/.exec(text)
    if (selection) {
      const dish_id = previous.choices?.[Number(selection[1]) - 1]
      if (!sameVersion || !dish_id) return say('Which dish should I search for again?')
      const selectedVenue = previous.venues?.[Number(selection[1]) - 1] ?? cart.restaurant_id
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
    const command = literal(venue ? text.slice(0, venue.index) : text)
    if (!command || /^(something|anything|food|lunch|dinner|something nice)$/.test(command.query))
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
    const matches = await call('search_restaurants', { query, quantity, basket_mode: 'append' })
    const best = matches.restaurants
      .filter(
        (r) =>
          r.best_match.eligible &&
          (!venue || r.restaurant.restaurant_id === venue[1]?.toUpperCase()) &&
          (!cart.restaurant_id || r.restaurant.restaurant_id === cart.restaurant_id),
      )
      .sort(
        (a, b) =>
          a.projected_eta_minutes - b.projected_eta_minutes ||
          a.projected_total - b.projected_total ||
          a.best_match.dish_id.localeCompare(b.best_match.dish_id),
      )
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
