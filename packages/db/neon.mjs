import pg from 'pg'

// Deliberately separate from the loopback-only migration/test runner.
// Accept only a standard Neon endpoint. Do not pass URL query overrides to pg.
export class NeonConfigurationError extends Error {}
function invalid(reason) { throw new NeonConfigurationError(reason) }

export function neonOptions(source, direct = false) {
  const raw = direct ? source.NEON_DIRECT_URL : source.NEON_POOL_URL
  const target = source.NEON_DIRECT_HOST
  if (direct ? source.NEON_POOL_URL : source.NEON_DIRECT_URL) invalid('conflicting direct and pooled settings')
  if (!/^ep-[a-z0-9-]+\.(?:[a-z0-9-]+\.)+neon\.tech$/.test(target ?? ''))
    invalid('first input must be the bare direct Neon hostname')
  if (target.split('.')[0].endsWith('-pooler')) invalid('first input is pooled; switch pooling off')
  if (!raw || !/^postgres(?:ql)?:\/\//i.test(raw) || /\s|["']$/u.test(raw))
    invalid('use only the PostgreSQL URL without command text, quotes or whitespace')
  let u
  try { u = new URL(raw) } catch { invalid('invalid PostgreSQL URL syntax') }
  const host = u.hostname
  if (host.split('.')[0].endsWith('-pooler') === direct)
    invalid(direct ? 'URL is pooled; switch pooling off' : 'pooled runtime URL required')
  if (host !== (direct ? target : target.replace('.', '-pooler.')))
    invalid('URL hostname differs from the verified endpoint')
  if (u.pathname !== '/twiggy_genie') invalid('select database twiggy_genie')
  if (u.port && u.port !== '5432') invalid('expected PostgreSQL port 5432')
  if (u.hash || !u.password) invalid('use the complete URL with a URL-encoded password and no fragment')
  let user, password
  try {
    user = decodeURIComponent(u.username)
    password = decodeURIComponent(u.password)
  } catch { invalid('invalid percent encoding in URL credentials') }
  if (user !== (direct ? 'twiggy_genie_owner' : 'twiggy_runtime'))
    invalid(direct ? 'select role twiggy_genie_owner' : 'select role twiggy_runtime')
  const q = u.searchParams
  if (new Set(q.keys()).size !== q.size) invalid('duplicate URL options')
  if ([...q.keys()].some(k => !['sslmode','channel_binding'].includes(k)))
    invalid('unsupported URL options; only sslmode and channel_binding allowed')
  if (q.has('channel_binding') && q.get('channel_binding') !== 'require') invalid('channel_binding must be require')
  if (q.has('sslmode') && !['require','verify-full'].includes(q.get('sslmode'))) invalid('sslmode must be require or verify-full')
  return {host,port:5432,user,password,database:'twiggy_genie',
    ssl:{rejectUnauthorized:true,servername:host},enableChannelBinding:true,max:direct?1:2,min:0,connectionTimeoutMillis:5000,idleTimeoutMillis:4000,query_timeout:12000,allowExitOnIdle:true}
}
export function hostedPool(env,direct=false){
 const db=new pg.Pool(neonOptions(env,direct))
 db.on('error',()=>console.warn('Idle database connection lost'))
 return db
}
