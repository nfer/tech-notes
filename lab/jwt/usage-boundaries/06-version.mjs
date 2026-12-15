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

const tokens = await Promise.all([
  issue({ sub: 'member-a', version: 1, jti: 'a1' }),
  issue({ sub: 'member-a', version: 1, jti: 'a2' }),
  issue({ sub: 'member-b', version: 1, jti: 'b1' }),
  issue({ sub: 'member-a', version: 2, jti: 'a3' }),
])
const versions = new Map([['member-a', 1], ['member-b', 1]])
const cache = new Map(versions)
versions.set('member-a', 2)
const { payload: old } = await jwtVerify(tokens[0], key, options)
assert.equal(cache.get(old.sub), old.version)
console.log('旧缓存（' + old.sub + ' 版本 ' + cache.get(old.sub) + '）：' + old.jti + ' 携带版本 ' + old.version + '，接受')
for (const [index, token] of tokens.entries()) {
  const { payload } = await jwtVerify(token, key, options)
  const accepted = versions.get(payload.sub) === payload.version
  assert.equal(accepted, index >= 2)
  console.log('刷新状态后（' + payload.sub + ' 版本 ' + versions.get(payload.sub) + '）：' + payload.jti + ' 携带版本 ' + payload.version + '，' + (accepted ? '接受' : '拒绝'))
}
