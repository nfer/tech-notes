import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'

const key = randomBytes(32)
const otherKey = randomBytes(64)
const claims = { sub: 'member-a' }
const options = { algorithms: ['HS256'] }
const allowed = await new SignJWT(claims).setProtectedHeader({ alg: 'HS256' }).sign(key)
const disallowed = await new SignJWT(claims).setProtectedHeader({ alg: 'HS512' }).sign(otherKey)
await jwtVerify(allowed, key, options)
await jwtVerify(disallowed, otherKey, { algorithms: ['HS512'] })
await assert.rejects(jwtVerify(disallowed, otherKey, options), { code: 'ERR_JOSE_ALG_NOT_ALLOWED' })
const [, payload, signature] = allowed.split('.')
const alteredHeader = Buffer.from(JSON.stringify({ alg: 'hs256' })).toString('base64url')
await assert.rejects(jwtVerify([alteredHeader, payload, signature].join('.'), key, options), {
  code: 'ERR_JOSE_ALG_NOT_ALLOWED',
})
console.log('允许列表：HS256')
console.log('HS256 令牌：接受')
console.log('HS512 令牌：算法不在允许列表')
console.log('算法名称写为 hs256：算法不在允许列表')
