import { argon2, randomBytes, createHash, timingSafeEqual, createHmac } from 'node:crypto'
export class Problem extends Error {
  status: number
  constructor(status: number, code: string) {
    super(code)
    this.status = status
  }
}
export const opaque = () => randomBytes(32).toString('base64url')
export const digest = (raw: string) => createHash('sha256').update(raw).digest()
export const csrf = (raw: string) =>
  createHmac('sha256', raw).update('twiggy-csrf-v1').digest('base64url')
const derive = (password: string, nonce: Buffer) =>
  new Promise<Buffer>((resolve, reject) => {
    argon2(
      'argon2id',
      {
        message: Buffer.from(password),
        nonce,
        memory: 19456,
        passes: 2,
        parallelism: 1,
        tagLength: 32,
      },
      (err, result) => (err ? reject(err) : resolve(result)),
    )
  })
const prefix = '$argon2id$v=19$m=19456,t=2,p=1$'
export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const hash = await derive(password, salt)
  return `${prefix + salt.toString('base64').replace(/=+$/, '')}$${hash.toString('base64').replace(/=+$/, '')}`
}
export async function matches(password: string, stored: unknown) {
  const parts =
    typeof stored === 'string' && stored.startsWith(prefix)
      ? stored.slice(prefix.length).split('$')
      : []
  const expected = Buffer.from(parts[1] ?? '', 'base64')
  const hash = await derive(password, Buffer.from(parts[0] ?? 'AAAAAAAAAAAAAAAAAAAAAA', 'base64'))
  return expected.length === 32 && timingSafeEqual(hash, expected)
}
