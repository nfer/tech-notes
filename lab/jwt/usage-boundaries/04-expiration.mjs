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

const oldToken = await issue({ sub: 'member-a', jti: 'old' }, now + 120)
const recentToken = await issue({ sub: 'member-a', jti: 'new' }, now + 30)
for (const [label, token, expiration] of [['旧令牌', oldToken, 120], ['新令牌', recentToken, 30]]) {
  const { payload } = await jwtVerify(token, key, options)
  assert.equal(payload.exp - now, expiration)
  console.log(label + '：接受，距离过期 ' + (payload.exp - now) + ' 秒')
}
await assert.rejects(jwtVerify(oldToken, key, { ...options, currentDate: new Date((now + 120) * 1000) }), { code: 'ERR_JWT_EXPIRED' })
console.log('验证时刻推进 120 秒，旧令牌：过期')
