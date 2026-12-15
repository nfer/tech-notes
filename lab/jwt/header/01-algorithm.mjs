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
// HS512 令牌换成 HS512 允许列表后能独立验签通过
await jwtVerify(disallowed, otherKey, { algorithms: ['HS512'] })
// 同一枚 HS512 令牌放进 HS256 允许列表则被拒绝
await assert.rejects(jwtVerify(disallowed, otherKey, options), { code: 'ERR_JOSE_ALG_NOT_ALLOWED' })
const [, payload, signature] = allowed.split('.')
// 手动把头部算法改成小写 hs256：头部变化使签名覆盖的内容随之改变，签名本身已失效；
// 但验证方先按允许列表查算法且大小写敏感，所以报「算法不在允许列表」而非签名错误。
const alteredHeader = Buffer.from(JSON.stringify({ alg: 'hs256' })).toString('base64url')
await assert.rejects(jwtVerify([alteredHeader, payload, signature].join('.'), key, options), {
  code: 'ERR_JOSE_ALG_NOT_ALLOWED',
})
console.log('允许列表：HS256')
console.log('HS256 令牌：接受')
console.log('HS512 令牌：算法不在允许列表')
console.log('HS512 令牌改用 HS512 允许列表：可独立验签通过')
console.log('算法名称写为 hs256：算法不在允许列表（头部已改使签名失效，验证方先按算法拦截，未到验签）')
