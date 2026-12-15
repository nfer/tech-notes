import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'

const key = randomBytes(32)
const now = 1800000000
const options = { algorithms: ['HS256'], issuer: 'urn:issuer', audience: 'urn:notes', currentDate: new Date(now * 1000) }

function issue(claims, expiration = now + 120) {
  return new SignJWT(claims).setProtectedHeader({ alg: 'HS256' })
    .setIssuer(options.issuer).setAudience(options.audience).setIssuedAt(now).setExpirationTime(expiration).sign(key)
}

const longToken = await issue({ sub: 'member-a', jti: 'long' }, now + 120)
const shortToken = await issue({ sub: 'member-a', jti: 'short' }, now + 30)
for (const [label, token, expiration] of [['长寿命令牌', longToken, 120], ['短寿命令牌', shortToken, 30]]) {
  const { payload } = await jwtVerify(token, key, options)
  assert.equal(payload.exp - now, expiration)
  console.log(label + '：接受，距离过期 ' + (payload.exp - now) + ' 秒')
}
// 推进 30 秒：短寿命令牌按自己的声明过期，长寿命令牌仍有效
await assert.rejects(jwtVerify(shortToken, key, { ...options, currentDate: new Date((now + 30) * 1000) }), { code: 'ERR_JWT_EXPIRED' })
await jwtVerify(longToken, key, { ...options, currentDate: new Date((now + 30) * 1000) })
console.log('验证时刻推进 30 秒，短寿命令牌：过期，长寿命令牌：接受')
// 推进 120 秒：长寿命令牌也按自己的声明过期
await assert.rejects(jwtVerify(longToken, key, { ...options, currentDate: new Date((now + 120) * 1000) }), { code: 'ERR_JWT_EXPIRED' })
console.log('验证时刻推进 120 秒，长寿命令牌：过期')
