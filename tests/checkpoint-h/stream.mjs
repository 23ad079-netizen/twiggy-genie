import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
export async function stream({ a, b, user, order, test, sql }) {
  const events = (w, n) =>
    fetch(w.origin + '/api/orders/' + order + '/events', {
      headers: { ...user.headers, 'Last-Event-ID': String(n) },
    })
  await test('SSE interrupt and release', async () => {
    const first = await events(a, 0)
    const reader = first.body.getReader()
    assert.match(new TextDecoder().decode((await reader.read()).value), /^id: 1\n/)
    await wait(150)
    const s = await a.rpc('stats')
    assert.equal(s.leased, 0)
    assert.equal(
      (
        await sql(
          "select 1 from pg_stat_activity where datname=current_database() and state like 'idle in transaction%'",
        )
      ).length,
      0,
    )
    await reader.cancel()
    await wait(250)
    assert.equal((await a.rpc('stats')).closed, s.closed + 1)
    return { leased: s.leased, closed: 1 }
  })
  await test('SSE cross-process replay and terminal cleanup', async () => {
    const stages = ['PLACED']
    let reads = 0
    while (stages.length < 5) {
      assert(++reads <= 14)
      const r = await events(reads % 2 ? b : a, stages.length)
      assert.equal(r.status, 200)
      for (const line of (await r.text()).split('\n')) {
        if (!line.startsWith('data: ')) continue
        const e = JSON.parse(line.slice(6))
        assert.equal(e.seq, stages.length + 1)
        stages.push(e.status)
      }
      if (stages.length < 5) await wait(10000)
    }
    assert.deepEqual(stages, ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'])
    assert.equal(await (await events(b, 5)).text(), '')
    const rows = await sql('select status from orders where next_due_at is null order by status')
    assert.deepEqual(
      rows.map((r) => r.status),
      ['CANCELLED', 'DELIVERED'],
    )
    assert.equal((await sql('select 1 from order_status_history')).length, 7)
    return { reads, stages, terminal: 2 }
  })
}
