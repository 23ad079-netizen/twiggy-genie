import React, { useCallback, useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { Cart, Profile, Tracking, OrderEvent, Menu } from '@twiggy/contracts'
import { Welcome, Form, brand } from './Auth.jsx'
import { consume, current } from './stream.mjs'
const money = (x) => '₹' + x.toLocaleString('en-IN', { maximumFractionDigits: 2 })
const time = (x) => new Date(x).toLocaleTimeString('en-IN')
const tabs = new BroadcastChannel('twiggy-session')
const refresh = () => location.reload()
tabs.onmessage = refresh
window.addEventListener('pageshow', (e) => {
  if (e.persisted) refresh()
})
let csrf = ''
async function api(path, body, method = body ? 'POST' : 'GET', signal) {
  const r = await fetch('/api/' + path, {
    method,
    cache: 'no-store',
    redirect: 'error',
    signal: signal ?? AbortSignal.timeout(31000),
    headers: body ? { 'content-type': 'application/json', 'x-csrf-token': csrf } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!r.ok) {
    if (r.status === 401 && csrf) {
      csrf = ''
      refresh()
    }
    throw Error((await r.json()).error.code)
  }
  if (r.headers.has('x-csrf-token')) csrf = r.headers.get('x-csrf-token')
  return path === 'chat' ? r : r.status === 204 ? null : r.json()
}
const reason = (e) =>
  ({
    EMPTY_CART: 'Your cart is empty. Choose a dish before reviewing your order.',
    BUDGET:
      'This change exceeds your budget. Check your cart cap and reduce the quantity or choose a cheaper dish.',
    RATE_LIMIT:
      'Too many requests. Wait a minute before trying again. Check your cart before repeating a change.',
    MODEL_LIMIT:
      'Search is rate limited. Try later or use Find with a dish name. Cart and tracking still work.',
    MODEL_DISABLED: 'Search is unavailable. Cart and tracking still work.',
    INVALID_INPUT: 'Check your details and try again.',
    INVALID_CREDENTIALS: 'Please check your credentials.',
    STALE_TURN: 'This conversation changed. Review the current cart.',
    TURN_BUSY: 'Another request is in progress. Refresh shortly.',
  })[e.message] ??
  (/^[A-Z_]+$/.test(e.message)
    ? e.message.replaceAll('_', ' ').toLowerCase()
    : 'Connection interrupted. Refresh to check the latest state.')
function Track({ id, busy, run }) {
  const [order, set] = useState(null),
    [tick, restart] = useState(0),
    [status, show] = useState('Connecting…')
  useEffect(() => {
    if (tick > 0) show('Connecting…')
    let closed = false,
      source,
      timer
    let generation = 0
    async function read() {
      const version = ++generation
      try {
        const next = Tracking.parse(await api('orders/' + id))
        if (closed || version !== generation) return
        set(next)
        if (['DELIVERED', 'CANCELLED'].includes(next.status)) {
          source?.close()
          show('Complete')
          return
        }
        if (!source) {
          source = new EventSource('/api/orders/' + id + '/events')
          source.onopen = () => show('Live')
          source.onerror = () => {
            show('Reconnecting…')
            if (source.readyState === 2) timer = setTimeout(() => restart((x) => x + 1), 4000)
          }
          let seq = next.history.length
          source.addEventListener('status', (event) => {
            const e = OrderEvent.parse(JSON.parse(event.data))
            if (e.order_id !== id || e.seq <= seq) return
            seq = e.seq
            read()
          })
        }
      } catch {
        if (!closed) show('Refresh to reconnect')
      }
    }
    read()
    return () => {
      closed = true
      source?.close()
      clearTimeout(timer)
    }
  }, [id, tick])
  return (
    <section className="tracking">
      <small>
        ORDER • {id.slice(0, 8)} · {status}
      </small>
      {order && (
        <React.Fragment>
          <h3>
            {order.status.replaceAll('_', ' ')} · {money(order.total)}
          </h3>
          <ol>
            {order.history.map((x) => (
              <li key={x.status}>
                {x.status.replaceAll('_', ' ')} · {time(x.at)}
              </li>
            ))}
          </ol>
          {order.can_cancel && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api('orders/' + id + '/cancel', {})
                  restart((x) => x + 1)
                })
              }
            >
              Cancel order
            </button>
          )}
        </React.Fragment>
      )}
      <button type="button" onClick={() => restart((x) => x + 1)}>
        Refresh status
      </button>
    </section>
  )
}
const quoteTime = (q) =>
  q?.sample ? q.sample.server + Math.max(0, performance.now() - q.sample.local) : Date.now()
function Basket({ cart, name, send, busy, profile, quote, clear, onReset }) {
  const [, set] = useState(0)
  const now = quoteTime(quote)
  const [confirmReset, setConfirmReset] = useState(false)
  useEffect(() => {
    if (quote) {
      const t = setInterval(() => set(Date.now()), 1000)
      const update = () => set(Date.now())
      document.addEventListener('visibilitychange', update)
      return () => {
        clearInterval(t)
        document.removeEventListener('visibilitychange', update)
      }
    }
  }, [quote])
  const view = quote?.cart ?? cart
  const enabled = !busy && current(quote, cart, now)
  return (
    <aside id="basket">
      <div className="row">
        <h2>{quote ? 'Review order' : 'Your cart'}</h2>
        <span className="badge">{view.items.length}</span>
      </div>
      {view.restaurant_id && <b>{name || view.restaurant_id}</b>}
      {!view.items.length && (
        <section className="empty">
          <img src="/plate.svg" alt="" />
          <h3>Ready when you are</h3>
          <p>Ask Genie for a dish to get started.</p>
        </section>
      )}
      {view.items.map(({ dish: d, quantity: q, line_total }) => (
        <section className="item" key={d.dish_id}>
          <div className="row">
            <b>{d.name}</b>
            <b>{money(line_total)}</b>
          </div>
          <p>
            {q} × {money(d.price)} · {d.veg_type} · Spice {d.spice_level}/5
          </p>
          {!quote && (
            <div className="edit">
              <button
                type="button"
                aria-label={'Decrease ' + d.name}
                disabled={busy || q === 1}
                onClick={() => send('make it ' + (q - 1) + ' for ' + d.dish_id, true)}
              >
                −
              </button>
              {q}
              <button
                type="button"
                aria-label={'Increase ' + d.name}
                disabled={busy || q >= 99}
                onClick={() => send('make it ' + (q + 1) + ' for ' + d.dish_id, true)}
              >
                +
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => send('swap ' + d.dish_id + ' for something less spicy', true)}
              >
                Swap for less spice
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => send('remove ' + d.dish_id, true)}
              >
                Remove
              </button>
            </div>
          )}
        </section>
      ))}
      {cart.limits.allergens?.length > 0 && <p>Avoid {cart.limits.allergens.join(', ')}</p>}
      {cart.limits.max_eta_minutes && <p>Within {cart.limits.max_eta_minutes} minutes</p>}
      {cart.limits.diet && <p>Diet · {cart.limits.diet}</p>}
      {cart.blockers.includes('BUDGET') && (
        <p role="alert">
          Your {money(cart.total)} cart exceeds the {money(cart.limits.max_total)} limit. Reduce
          quantity or remove an item.
        </p>
      )}
      {cart.policy_blocked && (
        <p role="alert">
          {cart.blockers.includes('UNRESOLVED_ALLERGEN')
            ? 'Unresolved allergy in Profile Settings. Update your profile to resolve it; starting a new session keeps profile restrictions.'
            : 'Ordering is paused for this session. Use Start new shopping session below to clear temporary session limits while keeping your profile settings.'}
        </p>
      )}
      {cart.cart_id && (
        <div className="session-recovery">
          {!confirmReset ? (
            <button type="button" disabled={busy} onClick={() => setConfirmReset(true)}>
              Start new shopping session
            </button>
          ) : (
            <fieldset aria-label="Confirm new shopping session">
              <p>
                End this shopping session? Current cart items, temporary session limits, and pending
                checkout approvals will be cleared. Your profile diet, allergies, and default budget
                will remain unchanged.
              </p>
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={async () => {
                  const ok = await onReset()
                  if (ok) setConfirmReset(false)
                }}
              >
                {busy ? 'Ending session…' : 'Confirm new session'}
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
            </fieldset>
          )}
        </div>
      )}
      {cart.blockers
        .filter((code) => code !== 'EMPTY_CART')
        .map((x) => (
          <p role="alert" key={x}>
            {x}
          </p>
        ))}
      {!!view.items.length && (
        <React.Fragment>
          <p className="row">
            Items <span>{money(view.subtotal)}</span>
          </p>
          <p className="row">
            Delivery & fees <span>{money(view.fee)}</span>
          </p>
          <h3 className="row">
            To pay <span>{money(view.total)}</span>
          </h3>
          <p>{view.eta_minutes ?? '—'} min estimated delivery</p>
          {quote ? (
            <React.Fragment>
              <p>
                {profile.address}, {profile.city} · {quote.delivery_summary}
              </p>
              <p>
                Valid until {time(quote.expires_at)} ·{' '}
                {Math.min(300, Math.max(0, Math.ceil((Date.parse(quote.expires_at) - now) / 1000)))}
                s
              </p>
              {quote.requires_extra && <p>Two separate approvals required above ₹2,000.</p>}
              <button
                type="button"
                className="primary"
                disabled={!enabled}
                onClick={() => {
                  if (current(quote, cart, quoteTime(quote)))
                    send('confirm', true, quote.display_id)
                }}
              >
                {!enabled
                  ? 'Review again'
                  : quote.stage === 'EXTRA'
                    ? 'Final approval · ' + money(view.total)
                    : quote.requires_extra
                      ? 'Approve step 1 · ' + money(view.total)
                      : 'Confirm order · ' + money(view.total)}
              </button>
              <button
                type="button"
                onClick={() => {
                  clear()
                  send('no')
                }}
                disabled={busy}
              >
                Back to cart
              </button>
            </React.Fragment>
          ) : (
            <button
              type="button"
              disabled={busy || cart.policy_blocked || !!cart.blockers.length}
              className="primary"
              onClick={() => send('review', true)}
            >
              Review order →
            </button>
          )}
        </React.Fragment>
      )}
    </aside>
  )
}
function App() {
  const [profile, setProfile] = useState(),
    [cart, setCart] = useState(),
    [name, restaurant] = useState(''),
    [error, warn] = useState(''),
    [busy, wait] = useState(false),
    [panel, open] = useState(''),
    [messages, setMessages] = useState([]),
    [quote, review] = useState(),
    [id, track] = useState(),
    [draft, type] = useState(''),
    [trace, log] = useState([]),
    [choices, choose] = useState([])
  const context = useRef({}),
    lock = useRef(false),
    bottom = useRef(null),
    input = useRef(null),
    cartButton = useRef(null),
    backButton = useRef(null),
    previousPanel = useRef('')
  useEffect(() => {
    if (panel === 'cart') backButton.current?.focus()
    else if (previousPanel.current === 'cart') cartButton.current?.focus()
    previousPanel.current = panel
  }, [panel])
  const sync = useCallback(async () => {
    const [c, w] = await Promise.all([api('cart'), api('workspace')])
    context.current = { conversation_id: w.conversation_id, revision: w.revision }
    track(w.order_id)
    setCart(Cart.parse(c))
    restaurant('')
    if (c.restaurant_id)
      restaurant(Menu.parse(await api('restaurants/' + c.restaurant_id + '/menu')).restaurant.name)
  }, [])
  const run = useCallback(async (fn) => {
    if (lock.current) return
    lock.current = true
    wait(true)
    warn('')
    try {
      await fn()
    } catch (e) {
      warn(reason(e))
    } finally {
      lock.current = false
      wait(false)
    }
  }, [])
  useEffect(() => {
    run(async () => {
      try {
        setProfile(Profile.parse(await api('profile')))
      } catch (e) {
        setProfile(null)
        if (e.message !== 'INVALID_CREDENTIALS') throw e
        return
      }
      await sync()
    })
  }, [run, sync])
  useEffect(() => {
    if (messages.length || trace.length || choices.length)
      bottom.current?.scrollIntoView({ block: 'nearest' })
  }, [messages, trace, choices])
  const add = (text, user = false) =>
    setMessages((m) => [...m, { text, user, key: crypto.randomUUID() }])
  async function endSession() {
    const targetCartId = cart?.cart_id
    const targetVersion = cart?.version
    if (!targetCartId || targetVersion === undefined || lock.current) return false
    let ok = false
    await run(async () => {
      await api('shopping-session/end', {
        confirmed: true,
        cart_id: targetCartId,
        cart_version: targetVersion,
      })
      ok = true
      review()
      choose([])
      log([])
      await sync()
      tabs.postMessage('changed')
      add(
        'Started a new shopping session. Your profile diet, allergies, and default budget are unchanged.',
      )
    })
    return ok
  }
  function send(message, button = false, display_id) {
    if (!message.trim() || lock.current) return
    const body = {
      ...context.current,
      message,
      turn_id: crypto.randomUUID(),
      display_id:
        display_id ??
        (/^(yes|confirm|approve|yes please|place order)$/i.test(message.trim()) &&
        current(quote, cart, quoteTime(quote))
          ? quote.display_id
          : undefined),
      cart_version: button ? cart.version : undefined,
    }
    run(async () => {
      type('')
      review()
      choose([])
      log([])
      open('')
      add(message, true)
      let next,
        reply = false
      try {
        await consume(await api('chat', body), body.turn_id, (e) => {
          switch (e.type) {
            case 'tool_started':
              log((t) => [...t, { name: e.name, key: crypto.randomUUID() }])
              break
            case 'tool_completed':
              log((t) => [...t.slice(0, -1), { ...e, key: t.at(-1)?.key ?? crypto.randomUUID() }])
              break
            case 'text_delta':
              setMessages((m) =>
                m.at(-1)?.turn === e.turn_id
                  ? [...m.slice(0, -1), { turn: e.turn_id, text: m.at(-1).text + e.text }]
                  : [...m, { turn: e.turn_id, text: e.text }],
              )
              reply = true
              break
            case 'choices':
              choose(e.items.map((d) => ({ ...d, quantity: e.quantity })))
              break
            case 'cart_changed':
              setCart(e.cart)
              break
            case 'quote':
              next = {
                ...e.quote,
                sample: e.issued_at
                  ? { server: Date.parse(e.issued_at), local: performance.now() }
                  : undefined,
              }
              add('Check the items, delivery details and total before approving.')
              reply = true
              break
            case 'receipt':
              track(e.order.order_id)
              add(
                'Order ' +
                  e.order.status.toLowerCase().replaceAll('_', ' ') +
                  ' · ' +
                  money(e.order.total),
              )
              reply = true
              break
            case 'error':
              throw Error(e.code)
          }
        })
        if (!reply) add('Your cart is up to date.')
      } catch (e) {
        next = null
        choose([])
        throw e
      } finally {
        await sync()
        tabs.postMessage('changed')
      }
      if (next) {
        review(next)
        open('cart')
      }
    })
  }
  const submit = (path, data) =>
    run(async () => {
      await api(path, data, path === 'profile' ? 'PATCH' : 'POST')
      tabs.postMessage('changed')
      refresh()
    })
  const [mobile, resize] = useState(() => window.matchMedia('(max-width: 800px)').matches)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 800px)')
    const change = () => resize(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  const drawer = mobile && panel === 'cart'
  const drawerProps = drawer
    ? {
        role: 'dialog',
        'aria-modal': true,
        'aria-label': 'Cart and order tracking',
        onKeyDown: (event) => {
          if (!drawer) return
          if (event.key === 'Escape') {
            event.preventDefault()
            open('')
          }
          if (event.key === 'Tab') {
            const buttons = Array.from(
              event.currentTarget.querySelectorAll('button:enabled'),
            ).filter((b) => b.offsetWidth)
            const edge = event.shiftKey ? buttons[0] : buttons.at(-1)
            if (event.target === edge) {
              event.preventDefault()
              ;(event.shiftKey ? buttons.at(-1) : buttons[0])?.focus()
            }
          }
        },
      }
    : {}
  if (profile === null) return <Welcome submit={submit} busy={busy} error={error} />
  if (!profile || !cart)
    return (
      <main className="form">
        {brand}
        <p>{error || 'Opening your table…'}</p>
        {error && (
          <button type="button" onClick={refresh}>
            Reload
          </button>
        )}
      </main>
    )
  if (panel === 'profile')
    return (
      <main className="form">
        {brand}
        <Form profile={profile} error={error} submit={submit} close={() => open('')} busy={busy} />
      </main>
    )
  return (
    <React.Fragment>
      <header inert={drawer}>
        {brand}
        <nav>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              review()
              open('profile')
            }}
          >
            ⌖ {profile.city} · Profile
          </button>
          <button type="button" disabled={busy} onClick={() => submit('logout', {})}>
            Sign out
          </button>
        </nav>
      </header>
      <main className="layout">
        <section className="chat" inert={drawer}>
          <div className="row">
            <div>
              <small>YOUR FOOD ASSISTANT</small>
              <h2>Chat with Genie</h2>
            </div>
            <button type="button" ref={cartButton} className="mobile" onClick={() => open('cart')}>
              {id ? 'Track order · ' : ''}Cart · {money(cart.total)}
            </button>
          </div>
          <div className="tags">
            {profile.diet} · Up to {money(profile.budget)}{' '}
            {profile.allergens.length ? ' · Avoid ' + profile.allergens.join(', ') : ''}{' '}
            {cart.limits.max_total !== undefined
              ? ' · Cart cap ' + money(cart.limits.max_total)
              : ''}
          </div>
          <div className="scroll" role="log" aria-label="Conversation">
            {!messages.length && (
              <div className="intro">
                <div className="spark">✦</div>
                <h1>
                  What are you
                  <br />
                  <i>craving today?</i>
                </h1>
                <p>Tell me a dish, a budget or a spice preference.</p>
                {['Find dosa', 'Find pizza under ₹300', 'Show cart'].map((x) => (
                  <button
                    type="button"
                    key={x}
                    onClick={() => {
                      input.current?.focus()
                      send(x)
                    }}
                    disabled={busy}
                  >
                    {x} ↗
                  </button>
                ))}
              </div>
            )}
            {messages.map((m) => (
              <p key={m.turn ?? m.key} className={m.user ? 'bubble mine' : 'bubble'}>
                {m.text}
              </p>
            ))}
            {choices.map((d, i) => (
              <button
                type="button"
                className="option"
                key={d.dish_id}
                disabled={busy}
                onClick={() => send('choose ' + (i + 1), true)}
              >
                {i + 1}. {d.name} · {d.quantity} × {money(d.price)} ·{' '}
                {d.restaurant_name || d.restaurant_id} · {d.veg_type}{' '}
                {d.projected_total !== undefined && '· Total ' + money(d.projected_total)} ·{' '}
                {d.eta_minutes} min · Spice {d.spice_level}/5
              </button>
            ))}
            {trace.length > 0 && (
              <div className="trace">
                <small>MCP ACTIVITY</small>
                {trace.map((t) => (
                  <span key={t.key}>
                    {t.name} {t.ok === undefined ? '…' : t.ok ? t.elapsed_ms + ' ms' : 'denied'}
                  </span>
                ))}
              </div>
            )}
            {busy && <p>Working on your request…</p>}
            <div ref={bottom} />
          </div>
          {error && (
            <div role="alert">
              {error}{' '}
              <button type="button" onClick={refresh}>
                Refresh cart & orders
              </button>
            </div>
          )}
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault()
              send(draft)
            }}
          >
            <input
              ref={input}
              aria-label="Message Genie"
              placeholder="Ask Genie for a dish…"
              value={draft}
              maxLength={1000}
              onChange={(e) => type(e.target.value)}
            />
            <button
              type="submit"
              className="primary"
              aria-label="Send message"
              disabled={busy || !draft.trim()}
            >
              ↑
            </button>
          </form>
          <small>Simulated ordering · No real payment or delivery</small>
        </section>
        <div {...drawerProps} className={'rail ' + (panel === 'cart' ? 'visible' : '')}>
          <button type="button" ref={backButton} className="mobile" onClick={() => open('')}>
            ← Back to chat
          </button>
          {!quote && id && <Track key={id} id={id} busy={busy} run={run} />}
          <Basket
            {...{ cart, name, send, busy, profile, quote }}
            clear={() => review()}
            onReset={endSession}
          />
        </div>
      </main>
    </React.Fragment>
  )
}
createRoot(document.getElementById('root')).render(<App />)
