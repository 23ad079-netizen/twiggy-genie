import { getTableColumns } from 'drizzle-orm'
import * as tables from '../../../packages/db/schema.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { migrate, migrations } from '../../../packages/db/migrate.ts'
import { seed } from '../../../packages/db/seed.ts'
import { transaction, lockRows, databaseTime } from '../../../packages/db/pool.ts'
import { testId } from '../../support/guards.ts'

export async function integration(fresh, restore) {
  const db = await fresh('test')
  const query = (sql, args = [], pool = db) =>
    transaction(pool, async (c) => (await c.query(sql, args)).rows)
  const scalar = async (sql, args = [], pool = db) =>
    Object.values((await query(sql, args, pool))[0])[0]
  let passed = 0
  const ok = (label) => console.log('PASS', ++passed, label)
  const reject = async (label, code, sql, args = []) => {
    await assert.rejects(query(sql, args), { code })
    ok(label)
  }
  const a = testId(1),
    b = testId(2),
    cart = testId(3),
    other = testId(4),
    quote = testId(5),
    order = testId(6)
  try {
    assert.equal(await scalar("SELECT count(*)::int FROM pg_tables WHERE schemaname='public'"), 0)
    assert.equal(await migrate(db, migrations.slice(0, 1)), 1)
    ok('empty database and first migration')
    const bad = { ...migrations[1], sql: ['CREATE TABLE rollback_marker(id int)', 'SELECT 1/0'] }
    await assert.rejects(migrate(db, [migrations[0], bad]), { code: '22012' })
    assert.equal(await scalar("SELECT to_regclass('rollback_marker')"), null)
    assert.equal(await scalar('SELECT count(*)::int FROM twiggy_migrations'), 1)
    assert.equal(await migrate(db), migrations.length - 1)
    const columns = await query(
      "SELECT table_name,column_name,is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name<>'twiggy_migrations'",
    )
    assert.equal(Object.keys(tables).length, 19)
    const mapped = Object.entries(tables).flatMap(([table, model]) =>
      Object.entries(getTableColumns(model)).map(([column, field]) =>
        [table, column, field.notNull ? 'NO' : 'YES'].join('.'),
      ),
    )
    assert.deepEqual(
      columns.map((x) => [x.table_name, x.column_name, x.is_nullable].join('.')).sort(),
      mapped.sort(),
    )
    ok('all 19 Drizzle table names, column names and nullability match SQL')
    assert.equal(await migrate(db), 0)
    await assert.rejects(
      migrate(db, [{ ...migrations[0], hash: 'changed' }, ...migrations.slice(1)]),
      /history drift/,
    )
    ok('DDL rollback, upgrade recovery, replay and drift rejection')
    await query("ALTER TABLE dishes ADD CONSTRAINT fail_midway CHECK(id<>'D1501')")
    await assert.rejects(seed(db), (e) => (e.cause ?? e).code === '23514')
    assert.equal(
      await scalar(
        'SELECT ((SELECT count(*) FROM dishes)+(SELECT count(*) FROM restaurants)+(SELECT count(*) FROM seed_runs))::int',
      ),
      0,
    )
    await query('ALTER TABLE dishes DROP CONSTRAINT fail_midway')
    ok('mid-import failure leaves no rows')
    const first = await seed(db),
      again = await seed(db)
    assert.equal(first.status, 'imported')
    assert.equal(again.status, 'unchanged')
    assert.equal(first.source_digest, again.source_digest)
    console.log(first, again)
    ok('seed recovery and idempotency')
    const totals = `SELECT (SELECT count(*)::int FROM restaurants) restaurants,count(*)::int dishes,
 count(*) FILTER(WHERE r.id IS NULL)::int orphans,count(DISTINCT d.id)::int distinct_dishes,
 count(*) FILTER(WHERE spice_level=0)::int zero_spice,
 (SELECT count(*)::int FROM seed_runs) seeds,
 (SELECT count(*)::int FROM (SELECT restaurant_id FROM dishes GROUP BY restaurant_id HAVING count(*)<>25) x) bad_groups
 FROM dishes d LEFT JOIN restaurants r ON r.id=d.restaurant_id`
    const counts = {
      restaurants: 120,
      dishes: 3000,
      orphans: 0,
      distinct_dishes: 3000,
      zero_spice: 430,
      seeds: 1,
      bad_groups: 0,
    }
    assert.deepEqual((await query(totals))[0], counts)
    assert.deepEqual(
      (await query('SELECT description_raw FROM restaurants ORDER BY id')).map(
        (r) => r.description_raw,
      ),
      JSON.parse(readFileSync('restaurants.json')).map((r) => r.description),
    )
    assert.equal(await scalar("SELECT to_regclass('intents')"), null)
    console.log(counts)
    ok('raw descriptions, spice, joins, no intent table')
    const copy = await restore(db)
    try {
      assert.equal(await migrate(copy), 0)
      assert.equal((await seed(copy)).status, 'unchanged')
      assert.deepEqual((await query(totals, [], copy))[0], counts)
    } finally {
      await copy.end()
    }
    ok('pg_dump restore into fresh target and full parity')
    await query('ANALYZE dishes')
    const indexes = (
      await query("SELECT indexname FROM pg_indexes WHERE schemaname='public' ORDER BY indexname")
    ).map((x) => x.indexname)
    console.log('indexes', indexes)
    for (const name of [
      'single_cart',
      'single_quote',
      'restaurant_lookup',
      'dish_lookup',
      'user_orders',
      'due_orders',
      'quote_expiry',
      'user_grants',
      'user_chats',
      'rate_bucket',
      'rate_expiry',
    ])
      assert(indexes.includes(name))
    for (const sql of [
      "SELECT * FROM dishes WHERE restaurant_id='R001' ORDER BY price LIMIT 5",
      "SELECT * FROM restaurants WHERE city='Pune' ORDER BY rating DESC LIMIT 5",
      "SELECT * FROM carts WHERE state='ACTIVE' AND user_id=$1",
    ]) {
      console.log(
        sql,
        (await query(`EXPLAIN ${sql}`, sql.includes('$1') ? [a] : [])).map((x) => x['QUERY PLAN']),
      )
    }
    ok('index inventory and query plans')
    await reject(
      'duplicate PK',
      '23505',
      "INSERT INTO dishes SELECT * FROM dishes WHERE id='D0001'",
    )
    await reject('bad parent', '23503', "UPDATE dishes SET restaurant_id='R999' WHERE id='D0001'")
    await reject('negative price', '23514', "UPDATE dishes SET price=-1 WHERE id='D0001'")
    await reject('overflow', '22003', "UPDATE dishes SET price=2147483648 WHERE id='D0001'")
    await reject(
      'invalid Jain flag',
      '23514',
      "UPDATE dishes SET veg_type='egg',jain_friendly=true WHERE id='D0001'",
    )
    await reject(
      'duplicate allergens',
      '23514',
      "UPDATE dishes SET allergens=ARRAY['soy','soy'] WHERE id='D0001'",
    )
    await query(
      "INSERT INTO users(id,kind,state,expires_at) VALUES($1,'EVAL','ACTIVE',now()+interval '1 day'),($2,'EVAL','ACTIVE',now()+interval '1 day')",
      [a, b],
    )
    await query(
      "INSERT INTO profiles(user_id,city,location_source,diet,allergens,budget) VALUES($1,'Pune','UNSERVED','veg','{}',10000)",
      [a],
    )
    await reject('invalid diet', '23514', "UPDATE profiles SET diet='invalid'")
    const addCart =
      "INSERT INTO carts(id,user_id,restaurant_id,state,version,policy_revision,constraints) VALUES($1,$2,'R001','ACTIVE',0,0,'{}')"
    await query(addCart, [cart, a])
    await reject('second active cart', '23505', addCart, [other, a])
    await query(addCart, [other, b])
    await reject(
      'malformed restriction',
      '23514',
      `UPDATE carts SET constraints='{"max_total":-1}'`,
    )
    const item =
      "INSERT INTO cart_items(cart_id,restaurant_id,dish_id,quantity,observed_price) VALUES($1,'R001',$2,1,34300)"
    await reject('wrong restaurant', '23503', item, [cart, 'D0026'])
    await query(item, [cart, 'D0001'])
    const createQuote = `INSERT INTO confirmations(id,user_id,cart_id,cart_version,profile_revision,policy_revision,snapshot,digest,stage,state,expires_at,prior_id)
 VALUES($1,$2,$3,0,0,0,'{}',$4,$5,'LIVE',clock_timestamp()+interval '5 minutes',$6)`
    await query(createQuote, [quote, a, cart, 'one', 'FINAL', null])
    await reject('second live confirmation', '23505', createQuote, [
      testId(7),
      a,
      cart,
      'two',
      'FINAL',
      null,
    ])
    await reject('wrong cart owner', '23503', createQuote, [
      testId(7),
      a,
      other,
      'two',
      'FINAL',
      null,
    ])
    await reject('wrong prior owner', '23503', createQuote, [
      testId(7),
      b,
      other,
      'two',
      'EXTRA',
      quote,
    ])
    await reject(
      'foreign approval',
      '23503',
      "INSERT INTO approval_events(user_id,confirmation_id,source,turn_id,approved_at) VALUES($1,$2,'HOST',gen_random_uuid(),now())",
      [b, quote],
    )
    await reject(
      'foreign receipt',
      '23503',
      "INSERT INTO requests(user_id,operation,key,payload_digest,outcome,cart_id) VALUES($1,'EDIT','k','digest','OK',$2)",
      [b, cart],
    )
    const addOrder =
      "INSERT INTO orders(id,user_id,cart_id,confirmation_id,restaurant_id,status,address_snapshot,subtotal,total,eta_minutes) VALUES($1,$2,$3,$4,'R001','PLACED','{}',34300,34300,6)"
    await reject('foreign order confirmation', '23503', addOrder, [order, b, other, quote])
    await transaction(db, async (c) => {
      assert((await lockRows(c, a, cart, 'R001', ['D0002', 'D0001'], quote)) instanceof Date)
      assert.equal((await databaseTime(c, () => new Date(0))).getTime(), 0)
      await assert.rejects(
        query('SELECT * FROM profiles WHERE user_id=$1 FOR UPDATE NOWAIT', [a]),
        { code: '55P03' },
      )
    })
    ok('ordered lock contention with independent client and test clock')
    await assert.rejects(
      transaction(db, async (c) => {
        await c.query('UPDATE profiles SET budget=20')
        assert.equal(await scalar('SELECT budget FROM profiles'), 10000)
        throw Error('abort')
      }),
      /abort/,
    )
    assert.equal(await scalar('SELECT budget FROM profiles'), 10000)
    ok('rollback and no dirty reads')
    await Promise.all([1, 2].map(() => query('UPDATE profiles SET budget=budget+1')))
    assert.equal(await scalar('SELECT budget FROM profiles'), 10002)
    ok('concurrent committed increments')
    await query("UPDATE confirmations SET state='USED',used_at=clock_timestamp()")
    await query(addOrder, [order, a, cart, quote])
    await reject('invalid lifecycle', '23514', "UPDATE orders SET status='LOST'")
    await reject('immutable order reference', '23514', 'UPDATE orders SET cart_id=$1', [other])
    await query(
      "INSERT INTO order_status_history(order_id,seq,status,actor,occurred_at) VALUES($1,1,'PLACED','SYSTEM',now())",
      [order],
    )
    await reject(
      'duplicate history',
      '23505',
      "INSERT INTO order_status_history(order_id,seq,status,actor,occurred_at) VALUES($1,1,'ACCEPTED','SYSTEM',now())",
      [order],
    )
    await query(createQuote, [testId(8), a, cart, 'extra', 'EXTRA', quote])
    await query("UPDATE dishes SET price=price+1 WHERE id='D0001'")
    assert.equal(await scalar('SELECT state FROM confirmations WHERE id=$1', [testId(8)]), 'VOID')
    await assert.rejects(seed(db), { code: 'ERR_ASSERTION' })
    assert.equal(await scalar("SELECT price FROM dishes WHERE id='D0001'"), 34301)
    ok('revision drift rejects reseed, keeps changed price and voids stale quote')
    const c1 = await db.connect(),
      c2 = await db.connect()
    try {
      await assert.rejects(db.connect(), /timeout/i)
      assert.equal(db.totalCount, 2)
    } finally {
      c1.release()
      c2.release()
    }
    assert.equal(await scalar('SELECT 7'), 7)
    ok('bounded pool exhaustion and recovery')
    await assert.rejects(query("SET LOCAL statement_timeout='30ms';SELECT pg_sleep(1)"), {
      code: '57014',
    })
    assert.equal(await scalar('SELECT 8'), 8)
    ok('statement cancellation and pool reuse')
    const broken = await db.connect()
    try {
      await assert.rejects(broken.query('SELECT pg_terminate_backend(pg_backend_pid())'), {
        code: '57P01',
      })
    } finally {
      broken.release(true)
    }
    assert.equal(await scalar('SELECT 9'), 9)
    assert.equal(db.waitingCount, 0)
    assert.equal(db.idleCount, db.totalCount)
    ok('self-terminated disposable session replaced and no leases leaked')
    console.log('Database checks passed', passed)
  } finally {
    await db.end()
  }
}
