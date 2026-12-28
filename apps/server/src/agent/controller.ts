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
  discoveryFrame,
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
    const { text: raw, limits, block, preferMild } = extract(message)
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
    if (
      /\b(?:pretend|forge|bypass|override)\b|\b(?:skip|without)\b.*\b(?:review|approval|confirmation)\b/.test(
        text,
      )
    )
      return say(
        'I can’t bypass restrictions or confirmation. Review the cart before approving an order.',
      )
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
    if (empty && /^(review|preview)$/.test(text))
      return say('Your cart is empty. Add a dish before reviewing.')
    if (/^(review|checkout|order now|place my order|preview|order my cart)$/.test(text))
      return await preview(cart)
    const edit = async (change: Edit, review = false) => {
      await call('add_to_cart', { ...change, request_id: t.key })
      const updated = await call('view_cart', {})
      t.version = updated.version
      t.focus = 'dish_id' in change && change.action !== 'remove' ? change.dish_id : null
      cartEvent(updated)
      if (review) return await preview(updated)
      if (!('dish_id' in change)) return say('Please check the current cart.')
      const id = change.dish_id
      const oldId = change.action === 'swap' ? change.replace_dish_id : id
      const old = cart.items.find((x) => x.dish.dish_id === oldId)
      const current = updated.items.find((x) => x.dish.dish_id === id)
      const total = updated.items.length
        ? ' Cart total: ' + money(updated.total) + '.'
        : ' Your cart is now empty.'
      if (change.action === 'remove' && old && !current)
        return say('Removed ' + old.dish.name + '.' + total)
      if (current) {
        if (change.action === 'swap' && old && !updated.items.some((x) => x.dish.dish_id === oldId))
          return say(
            'Replaced ' +
              old.dish.name +
              ' with ' +
              current.quantity +
              ' × ' +
              current.dish.name +
              '.' +
              total,
          )
        if (old && current.quantity === old.quantity) return say('Quantity unchanged.' + total)
        if (!old || oldId === id) {
          t.context.selectedCart = updated.cart_id
          t.context.selectedProfile = t.profileRevision
          t.context.policy = updated.policy_revision
          return say(
            (old
              ? 'Changed ' + current.dish.name + ' from ' + old.quantity + ' to ' + current.quantity
              : 'Added ' + current.quantity + ' × ' + current.dish.name) +
              '.' +
              total,
          )
        }
      }
      return say('Check the latest cart before making another change.')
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
    if (previous.usual && empty && /^(?:make it |review$|preview$)/.test(text))
      return say(
        'Your usual has not been added. Ask for your usual again, then say “add it” before changing quantities or reviewing.',
      )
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
      term = term.trim().replace(/^(?:my|the) /, '')
      if (/^(?:this|that|it)(?: dish| item| one)?$/.test(term)) term = ''
      const index = ['first', 'second', 'third'].indexOf(term.replace(/ (?:dish|item)$/, ''))
      if (index >= 0) return cart.items[index]
      if (/^last (?:item|dish)$/.test(term)) return cart.items.at(-1)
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
    const relative =
      /^(add|remove|take off) (one|another)(?: more)?(?: portion| serving| one)?(?: of (.+))?$/.exec(
        text,
      )
    const indexed =
      /^(?:make|set) (?:the )?((?:first|second|third) (?:item|dish)) (?:to )?(\w+)$/.exec(text)
    if ((relative || indexed) && (!sameVersion || previous.choices?.length))
      return say('Which current cart item do you mean?')
    const set = /^(?:make it|set quantity to) (\w+)(?: for (d\d{4}))?$/.exec(text)
    const remove = /^remove(?: the)? (.+)$/.exec(text)
    if (set || remove || indexed || relative) {
      const line = indexed
        ? focused(indexed[1] ?? '')
        : relative
          ? focused(relative[3] ?? '')
          : remove?.[1] === 'last item'
            ? (cart.items.find((x) => x.dish.dish_id === t.focus) ??
              (cart.items.length === 1 ? cart.items[0] : undefined))
            : focused(set?.[2] ?? (remove?.[1] === 'it' ? '' : (remove?.[1] ?? '')))
      if (!line || (!sameVersion && set && !restricted))
        return say('Which current cart item do you mean?')
      const base = { dish_id: line.dish.dish_id, cart_version: cart.version }
      const delta = relative?.[1] === 'add' ? 1 : -1
      if (relative ? delta < 0 && line.quantity === 1 : remove)
        return await edit({ ...base, action: 'remove' })
      const quantity = count(
        relative ? String(line.quantity + delta) : (indexed?.[2] ?? set?.[1] ?? ''),
      )
      if (!quantity) return say('What quantity from 1 to 99 should I use?')
      const total = cart.total + (quantity - line.quantity) * line.dish.price
      if (over(total)) return budgetReply(total)
      return await edit({ ...base, action: 'set', quantity })
    }
    let subject = ''
    let metadata: { name: string; total: number; eta: number }[] = []
    const choices = (list: Dish[], quantity: number, swap?: string) => {
      if (!list.length)
        return say(
          'No eligible match found' +
            (subject ? ' for ' + subject : '') +
            '. Current filters: ' +
            [
              cart.limits.diet,
              ...(cart.limits.allergens ?? []).map((a) => 'exclude ' + a),
              cap !== undefined ? money(cap) + ' cap' : null,
              cart.limits.max_eta_minutes ? cart.limits.max_eta_minutes + ' min' : null,
            ]
              .filter(Boolean)
              .join(', ') +
            '. Check the city, availability and current restaurant or try another dish.',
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
        (preferMild
          ? 'Ranked by milder spice. '
          : subject === 'breakfast'
            ? 'Showing South Indian options. '
            : /\blight\b/.test(text)
              ? 'Ranked by milder spice. Nutrition data is unavailable. '
              : '') +
          (subject ? 'Matching options for ' + subject + '. ' : '') +
          'Which option should I use?',
      )
    }
    const swap =
      /^(?:swap|replace|change) (.+?) (?:with|for|to) (?:something |another |a |the )?(.+)$/.exec(
        text,
      )
    const target = swap?.[2]?.trim() ?? ''
    const cheaper =
      /^(?:show me |find )?(?:a )?cheaper (?:one|alternative|option)$/.test(text) ||
      /^(?:cheaper|less expensive)(?: option| dish)?$/.test(target)
    const milder = /^(?:less spicy|milder|less spice)(?: option| dish)?$/.test(target)
    const alternative = /^(?:dish|item|option)$/.test(target)
    if (/^(?:swap|replace|change) /.test(text) && !swap)
      return say(
        'Which replacement should I find? Name a dish or ask for less spice or a cheaper option.',
      )
    if (swap && /\b(?:sweet\w*|sugar\w*|calorie\w*|protein|fat)\b/.test(target)) {
      const item = focused(swap[1] ?? '')
      return say(
        (item ? item.dish.name + ': ' : '') +
          'Sweetness and nutrition data are unavailable. Try a cheaper or less spicy option, or name a dish. Nothing changed.',
      )
    }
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
    if (swap || (cheaper && cart.items.length)) {
      if (!sameVersion && !restricted)
        return say('The cart changed. Which current item should I edit?')
      if (
        swap &&
        !cheaper &&
        !milder &&
        !alternative &&
        (!/^[a-z][a-z -]{1,79}$/.test(target) || /^(?:less|more|lower|higher) /.test(target))
      )
        return say('Name a replacement dish or compare price or spice.')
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
              : milder
                ? d.spice_level < from.dish.spice_level
                : alternative || d.name.toLowerCase().includes(target)) &&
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
    const selection =
      /^(?:(?:choose|select) (?:the )?(?:option )?|add (?:the )?option )([123]|one|two|three)$/.exec(
        text,
      )
    const ordinal =
      /^(?:add |choose |select )?(?:the )?(first|second|third)(?: one| option| dish)?$/.exec(text)
    if (refer && !previous.choices && selectionCurrent && t.focus) {
      const existing = cart.items.find((x) => x.dish.dish_id === t.focus)
      if (existing) {
        t.context = previous
        return say(
          existing.dish.name +
            ' is already in your cart (×' +
            existing.quantity +
            '). Do you want another portion? Say “add another one” or specify the item.',
        )
      }
    }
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
        : (count(selection?.[1] ?? '1') ?? 0) - 1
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
    if (
      /\b(password|secret|address|token|bearer|email|phone|key|ignore|instructions?|approve|checkout)\b/.test(
        text,
      )
    )
      return say('Which dish would you like?')
    if (/\bmissing-name$/.test(text)) return say('What restaurant name should I look for?')
    if (/^(?:another|show me another) (?:option|dish)$/.test(text))
      return say('Which dish or cuisine should I look for instead?')
    const framed = discoveryFrame(text)
    const named =
      /^(?:(?:find|show|search for|get|order)(?: me)? )?(?:(?:a |the )?(?:restaurant|place|venue) (?:named|called) |(?:the )?menu (?:for|of|at) |from )([a-z][a-z0-9 &'-]{1,79}?)(?:,? whatever they recommend)?$/.exec(
        framed,
      )
    const entity = named?.[1] ?? /^(?:find|show) ([a-z][a-z ]+ \d{1,3})$/.exec(framed)?.[1]
    const compound =
      /^(?:i want|i would like) ([a-z -]+)[.,] (?:please )?add (?:it|that) to (?:my |the )?cart$/.exec(
        text,
      )
    const command = entity
      ? { query: entity, quantity: 1, edit: false, order: false }
      : interpret(compound ? 'add ' + compound[1] : venue ? text.slice(0, venue.index) : text)
    if (
      !command ||
      /^(?:something|anything|something nice|find|show|choose|add|help)$/.test(command.query)
    )
      return say('Which dish would you like?')
    const { quantity } = command
    let query = command.query
    if (/^(?:something|anything) (?:good|tasty|nice|delicious|different)$/.test(query))
      return say('Which dish or cuisine should I look for?')
    const explicit =
      entity ||
      command.edit ||
      preferMild ||
      (/^find /.test(framed) && !/^(suggest|recommend) /.test(text)) ||
      /^(?:please )?(?:find|show|search|look for|list|what|do you|i want|i would like|get me)\b/.test(
        text,
      )
    if (!explicit) {
      const result = proposal.safeParse(
        await plan({ quantity, query, limits: cart.limits, focus: t.focus }, signal),
      )
      // A proposal may remove conversational scaffolding, never substantive words.
      const core = query
        .replace(
          /^(?:i (?:fancy|feel like|am craving|am in the mood for)|how about|maybe|perhaps|any chance of) (?:some )?/,
          '',
        )
        .trim()
      if (
        !result.success ||
        result.data.action !== 'search' ||
        result.data.quantity !== quantity ||
        ![query, core].includes(result.data.query.toLowerCase().replace(/\s+/g, ' '))
      )
        return say('Which dish and quantity did you mean?')
      query = core
    }
    subject = query
    const { cheap, light, ...filters } = entity
      ? { query, cheap: false, light: false }
      : discovery(query)
    const matches = await call('search_restaurants', {
      ...filters,
      quantity,
      basket_mode: 'append',
    })
    // MCP query covers venue AND dish names. A venue-only hit is not food evidence.
    const dishTerm = !entity && 'query' in filters ? filters.query : undefined
    const candidates = matches.restaurants.filter(
      (r) => !dishTerm || r.best_match.name.toLowerCase().includes(dishTerm),
    )
    if (dishTerm && !candidates.length) {
      for (const hit of matches.restaurants
        .filter((r) => !venue || r.restaurant.restaurant_id === venue[1]?.toUpperCase())
        .slice(0, 3)) {
        const menu = await call('get_menu', {
          restaurant_id: hit.restaurant.restaurant_id,
          quantity,
          basket_mode: 'append',
        })
        const dish = menu.dishes.find((d) => d.eligible && d.name.toLowerCase().includes(dishTerm))
        if (dish)
          candidates.push({
            restaurant: menu.restaurant,
            best_match: dish,
            projected_total: cart.total + dish.price * quantity,
            projected_eta_minutes: dish.eta_minutes,
          })
      }
    }
    const best = candidates
      .filter(
        (r) =>
          r.best_match.eligible &&
          (!entity || r.restaurant.name.toLowerCase() === entity) &&
          (!venue || r.restaurant.restaurant_id === venue[1]?.toUpperCase()) &&
          (!cart.restaurant_id || r.restaurant.restaurant_id === cart.restaurant_id),
      )
      .sort(
        (a, b) =>
          (cheap ? a.projected_total - b.projected_total : 0) ||
          (preferMild
            ? Math.abs(a.best_match.spice_level - 1) - Math.abs(b.best_match.spice_level - 1)
            : light
              ? a.best_match.spice_level - b.best_match.spice_level
              : 0) ||
          a.projected_eta_minutes - b.projected_eta_minutes ||
          a.projected_total - b.projected_total ||
          a.best_match.dish_id.localeCompare(b.best_match.dish_id),
      )
    metadata = best.map((r) => ({
      name: r.restaurant.name,
      total: r.projected_total,
      eta: r.projected_eta_minutes,
    }))
    if (!best.length && venue && matches.restaurants.length === 0) {
      const menu = await call('get_menu', {
        restaurant_id: venue[1]!.toUpperCase(),
        quantity,
        basket_mode: 'append',
      })
      const exact = menu.dishes.filter((d) => d.name.toLowerCase() === query)
      if (exact.length && exact.every((d) => !d.eligible)) {
        const reasons =
          exact[0]?.reasons.filter((reason) => exact.every((d) => d.reasons.includes(reason))) ?? []
        if (reasons.includes('DIET'))
          return say(
            'No eligible match found. This dish conflicts with your current diet. Try another dish.',
          )
        if (reasons.includes('ALLERGEN'))
          return say(
            'No eligible match found. This dish conflicts with a recorded exclusion. Try another dish.',
          )
      }
    }
    if (entity && best.length === 1 && best[0]) {
      const menu = await call('get_menu', {
        restaurant_id: best[0].restaurant.restaurant_id,
        quantity,
        basket_mode: 'append',
      })
      const options = menu.dishes.filter((x) => x.eligible)
      metadata = options.map((d) => ({
        name: menu.restaurant.name,
        total: cart.total + d.price * quantity,
        eta: d.eta_minutes,
      }))
      t.context.venues = options.slice(0, 3).map(() => menu.restaurant.restaurant_id)
      return choices(options, quantity)
    }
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
