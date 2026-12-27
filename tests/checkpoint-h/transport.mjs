import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
export async function transport({ a, b, account, test }) {
  const user = await account(a)
  const { token } = await (await user.post(a, 'mcp-token', {})).json()
  assert(token)
  const probe = async () =>
    (await fetch(b.origin + '/mcp', { headers: { authorization: 'Bearer ' + token } })).status
  await test('cross-worker grant', async () => {
    assert.equal(await probe(), 405)
    return { authenticated: true }
  })
  for (const mode of ['disconnect', 'deadline'])
    await test(mode, async () => {
      const start = performance.now()
      const before = await b.rpc('stats')
      await b.rpc('stall')
      const abort = new AbortController()
      const response = fetch(b.origin + '/mcp', {
        signal: abort.signal,
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + token,
          accept: 'text/event-stream, application/json',
          'content-type': 'application/json',
          'mcp-protocol-version': '2025-11-25',
        },
        body: JSON.stringify({
          id: 1,
          jsonrpc: '2.0',
          method: 'tools/call',
          params: { name: 'view_cart', arguments: {} },
        }),
      }).then(
        async (r) => {
          await r.text().catch(() => {})
          return r.status
        },
        (e) => e.name,
      )
      for (let n = 0; !(await b.rpc('stats')).held; n++) {
        assert(n < 200)
        await wait(10)
      }
      const armed = await b.rpc('stats')
      assert.equal(armed.listener, 2)
      assert.equal(armed.timers, 1)
      if (mode === 'disconnect') {
        abort.abort()
        assert.equal(await response, 'AbortError')
      } else assert([200, 503].includes(await response))
      let s
      for (let i = 0; i < 100; i++) {
        s = await b.rpc('stats')
        if (!s.active && !s.held && !s.leased) break
        await wait(20)
      }
      const events = s.events.slice(before.events.length).map((x) => x.event)
      assert(events.includes('disposed'))
      if (mode === 'disconnect') {
        assert(!events.includes('finish'))
        assert.equal(s.aborted - before.aborted, 1)
      } else {
        assert(events.includes('deadline'))
        assert.equal(s.deadlines - before.deadlines, 1)
        assert(performance.now() - start >= 19950)
      }
      assert(performance.now() - start < (mode === 'deadline' ? 23000 : 3000))
      assert.equal(s.listener + s.timers + s.leased + s.active + s.failed + s.waiting, 0)
      assert.equal(s.started, s.disposed)
      return {
        events,
        listener: s.listener,
        leased: s.leased,
        timers: s.timers,
        disposed: s.disposed,
      }
    })
  await test('cross-worker revocation', async () => {
    assert.equal((await user.post(a, 'logout', {})).status, 204)
    assert.equal(await probe(), 401)
    return { logout: 204, denied: 401 }
  })
}
