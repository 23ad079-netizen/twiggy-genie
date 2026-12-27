// Real separate process. Terminate at the next checkout of a connection after A committed.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { openPool, transaction } from '../../packages/db/dist/pool.js'
import { editCart } from '../../apps/server/dist/commerce/cart.js'
import { resolveGrant } from '../../apps/server/dist/auth/grants.js'
process.once('message', async ({ database, raw, input }) => {
  assert.equal(process.env.NODE_ENV, 'test')
  assert(/^twiggy_test_[a-f0-9]{16}$/.test(database))
  const db = openPool({
    database,
    user: 'twiggy_test',
    host: '127.0.0.1',
    port: 55439,
    password: readFileSync('.twiggy/cluster.local', 'utf8'),
  })
  const row = await transaction(
    db,
    async (c) =>
      (await c.query("SELECT current_database() db,current_setting('data_directory') dir")).rows[0],
  )
  assert.equal(row.db, database)
  assert.equal(resolve(row.dir).toLowerCase(), resolve('.twiggy/data').toLowerCase())
  let count = 0
  const boundary = {
    connect: () => {
      if (++count === 2) process.exit(75)
      return db.connect()
    },
  }
  await editCart(boundary, (c) => resolveGrant(c, raw, 'WEB'), input)
  process.exit(1)
})
