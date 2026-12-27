import { readFileSync } from 'node:fs'
import { openPool } from '../../packages/db/dist/pool.js'
import { application, errors } from '../../apps/server/dist/app.js'
import { bearer } from '../../apps/server/dist/auth/grants.js'
import assert from 'node:assert/strict'
const database = process.argv[2]
assert(/^twiggy_test_[0-9a-f]{16}$/.test(database))
const db = openPool({
  host: '127.0.0.1',
  port: 55439,
  database,
  user: 'twiggy_test',
  password: readFileSync('.twiggy/cluster.local', 'utf8'),
})
const app = application(db, { NODE_ENV: 'test', PUBLIC_ORIGIN: 'http://127.0.0.1:3000' }, () => {})
app.get('/who', bearer(db), (_, res) => res.json(res.locals.principal))
app.use(errors)
const server = app.listen(0, '127.0.0.1', () => process.send(server.address().port))
process.once('disconnect', () => {
  server.closeAllConnections()
  server.close(() => db.end())
})
