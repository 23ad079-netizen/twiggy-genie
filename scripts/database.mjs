import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  unlinkSync,
  realpathSync,
} from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { openPool, transaction } from '../packages/db/pool.ts'
import { migrate } from '../packages/db/migrate.ts'
import { testDatabase, testTarget } from '../tests/support/guards.ts'

const action = process.argv[2]
const home = resolve('.twiggy')
const data = resolve(home, 'data')
const key = resolve(home, 'cluster.local')
const user = 'twiggy_test'
const run = (command, args) => {
  const result = spawnSync(command, args, { windowsHide: true, timeout: 60000, stdio: 'ignore' })
  if (result.status !== 0) throw Error(`${command} failed (${result.status})`)
}
const samePath = (path) => assert.equal(realpathSync.native(path).toLowerCase(), path.toLowerCase())
const verifyDir = () => {
  samePath(data)
  assert.equal(readFileSync(resolve(data, 'twiggy.local'), 'utf8'), password)
}
const start = () => {
  verifyDir()
  run('pg_ctl.exe', [
    '-D',
    data,
    '-l',
    resolve(home, 'server.log'),
    '-o',
    '-h 127.0.0.1 -p 55439',
    '-w',
    'start',
  ])
}
const stop = () => {
  verifyDir()
  const pid = readFileSync(resolve(data, 'postmaster.pid'), 'utf8').split(/\r?\n/)
  assert.equal(resolve(pid[1]).toLowerCase(), data.toLowerCase())
  assert.equal(pid[3], '55439')
  run('pg_ctl.exe', ['-D', data, '-m', 'fast', '-w', 'stop'])
}
let password
async function main() {
  assert(
    [
      'start',
      'stop',
      'seed',
      'migrate',
      'test',
      'auth',
      'token',
      'cart',
      'policy',
      'readiness',
      'mcp',
      'inspector',
      'browser',
      'transport',
      'agent',
      'agent-live',
      'agent-recovery',
      'checkout',
      'lifecycle',
      'catalogue',
      'serve',
    ].includes(action),
  )
  if (
    Object.keys(process.env).some(
      (k) => /^(PG|.*DATABASE_URL$|.*NEON.*URL$)/i.test(k) && process.env[k],
    )
  )
    throw Error('Remove conflicting database settings in this shell')
  if (action === 'start' && !existsSync(home)) {
    mkdirSync(home, { mode: 0o700 })
    const tmp = resolve(home, 'init.tmp')
    password = randomBytes(32).toString('hex')
    writeFileSync(tmp, `${password}\n`, { flag: 'wx', mode: 0o600 })
    try {
      run('initdb.exe', [
        '-D',
        data,
        '-U',
        user,
        '--auth=scram-sha-256',
        `--pwfile=${tmp}`,
        '--encoding=UTF8',
        '--locale=C',
      ])
    } finally {
      unlinkSync(tmp)
    }
    for (const file of [key, resolve(data, 'twiggy.local')])
      writeFileSync(file, password, { flag: 'wx', mode: 0o600 })
  }
  samePath(home)
  password = readFileSync(key, 'utf8')
  verifyDir()
  if (action === 'stop') {
    stop()
    console.log('Stopped dedicated cluster')
    return
  }
  if (
    action === 'start' &&
    spawnSync('pg_ctl.exe', ['-D', data, 'status'], { stdio: 'ignore', windowsHide: true })
      .status === 3
  )
    start()
  const connect = async (database) => {
    const db = openPool({ host: '127.0.0.1', port: 55439, database, user, password })
    try {
      const [row] = await transaction(
        db,
        async (c) =>
          (
            await c.query(
              "SELECT current_database() db,current_user role,current_setting('data_directory') dir,inet_server_port() port",
            )
          ).rows,
      )
      assert.equal(row.db, database)
      assert.equal(row.role, user)
      assert.equal(row.port, 55439)
      assert.equal(resolve(row.dir).toLowerCase(), data.toLowerCase())
      return db
    } catch (error) {
      await db.end()
      throw error
    }
  }
  const created = new Map()
  const identify = async (c, name) =>
    (
      await c.query(
        'SELECT oid::text AS oid,pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname=$1',
        [name],
      )
    ).rows[0]
  const cleanup = async () => {
    for (const [name, oid] of created) {
      verifyDir()
      assert(/^twiggy_(test|restore)_[a-f0-9]{16}$/.test(name))
      const admin = await connect('postgres')
      try {
        const c = await admin.connect()
        try {
          assert.deepEqual(await identify(c, name), { oid, owner: user })
          await c.query(`DROP DATABASE "${name}"`)
          assert.equal(await identify(c, name), undefined)
          console.log('Verified current-run disposable database removed')
        } finally {
          c.release()
        }
      } finally {
        await admin.end()
      }
    }
  }
  const create = async (name) => {
    assert(/^twiggy_(dev|(?:test|restore)_[a-f0-9]{16})$/.test(name))
    const admin = await connect('postgres')
    try {
      const c = await admin.connect()
      try {
        if (!(await c.query('SELECT 1 FROM pg_database WHERE datname=$1', [name])).rows.length) {
          await c.query(`CREATE DATABASE "${name}"`)
          if (name !== 'twiggy_dev') created.set(name, (await identify(c, name)).oid)
        } else assert.equal(name, 'twiggy_dev')
      } finally {
        c.release()
      }
    } finally {
      await admin.end()
    }
    return connect(name)
  }
  if (
    [
      'test',
      'auth',
      'token',
      'cart',
      'policy',
      'readiness',
      'mcp',
      'inspector',
      'browser',
      'transport',
      'agent',
      'agent-live',
      'agent-recovery',
      'checkout',
      'lifecycle',
      'catalogue',
    ].includes(action)
  ) {
    try {
      process.env.NODE_ENV = 'test'
      testDatabase({ NODE_ENV: 'test', TEST_DATABASE_URL: testTarget })
      const fresh = (kind) => create(`twiggy_${kind}_${randomBytes(8).toString('hex')}`)
      if (action !== 'test') {
        const db = await fresh('test')
        try {
          const { exercise } =
            action === 'transport' || action === 'agent' || action.startsWith('agent-')
              ? await import(
                  '../tests/agent/' + (action.startsWith('agent-') ? 'agent' : action) + '.mjs'
                )
              : action === 'readiness' || action === 'browser'
                ? await import('../tests/mcp/role.mjs')
                : action === 'mcp' || action === 'inspector'
                  ? await import('../tests/mcp/integration.mjs')
                  : action === 'checkout' || action === 'lifecycle'
                    ? await import('../tests/orders/integration.mjs')
                    : action === 'cart' || action === 'policy'
                      ? await import('../tests/cart/integration.mjs')
                      : action === 'catalogue'
                        ? await import('../tests/catalogue/integration.mjs')
                        : await import('../tests/identity/http.mjs')
          await exercise(action, db, connect)
        } finally {
          await db.end()
        }
        return
      }
      const { integration } = await import('../tests/fixtures/catalogue/integration.mjs')
      const restore = async (source) => {
        const target = await fresh('restore')
        try {
          const name = async (db) =>
            transaction(
              db,
              async (c) => (await c.query('select current_database() as name')).rows[0].name,
            )
          const from = await name(source),
            to = await name(target)
          assert(
            /^twiggy_test_[0-9a-f]{16}$/.test(from) && /^twiggy_restore_[0-9a-f]{16}$/.test(to),
          )
          const args = ['-h', '127.0.0.1', '-p', '55439', '-U', user, '-w']
          const options = {
            windowsHide: true,
            timeout: 30000,
            maxBuffer: 16000000,
            env: { ...process.env, PGPASSWORD: password },
          }
          const dump = spawnSync('pg_dump.exe', [...args, '-Fc', from], options)
          assert.equal(dump.status, 0, 'dump failed')
          const recovery = spawnSync(
            'pg_restore.exe',
            [...args, '--exit-on-error', '--single-transaction', '-d', to],
            { ...options, input: dump.stdout },
          )
          assert.equal(recovery.status, 0, 'restore failed')
          return target
        } catch (err) {
          await target.end()
          throw err
        }
      }
      await integration(fresh, restore)
    } finally {
      await cleanup()
    }
    return
  }
  const db = action === 'start' ? await create('twiggy_dev') : await connect('twiggy_dev')
  try {
    if (action === 'start')
      console.log('Dedicated PostgreSQL cluster ready, twiggy_dev on loopback port 55439')
    if (action === 'serve') {
      const { application } = await import('../apps/server/dist/app.js')
      const app = application(db, {
        ...process.env,
        NODE_ENV: 'development',
        PUBLIC_ORIGIN: 'http://127.0.0.1:3000',
      })
      const { default: express } = await import('express')
      app.use(express.static(resolve('apps/web/dist')))
      app.get('/{*path}', (_, res) => res.sendFile(resolve('apps/web/dist/index.html')))
      await new Promise((done, fail) => {
        const server = app.listen(3000, '127.0.0.1', () =>
          console.log('Auth listening on loopback port 3000'),
        )
        server.once('error', fail)
        process.once('SIGINT', () => server.close(done))
      })
    }
    if (action === 'migrate') console.log('Migrations applied', await migrate(db))
    if (action === 'seed') console.log(await (await import('../packages/db/seed.ts')).seed(db))
  } finally {
    await db.end()
  }
}
main().catch((error) => {
  console.error(
    'Database command failed',
    error.code ?? error.name,
    error.constraint ?? 'see failing gate',
    error.stack
      ?.split('\n')
      .filter((line) => line.includes('file:///'))
      .slice(0, 3),
  )
  process.exitCode = 1
})
