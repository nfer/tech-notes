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

const token = await issue({ sub: 'member-a', role: 'admin' })
const records = new Map([['member-a', 'admin']])
const cache = new Map(records)
records.set('member-a', 'user')
const { payload } = await jwtVerify(token, key, options)
assert.equal(payload.role, 'admin')
assert.equal(cache.get(payload.sub), 'admin')
assert.equal(records.get(payload.sub), 'user')
console.log('按令牌角色授权：' + decision(payload.role))
console.log('按旧缓存授权：' + decision(cache.get(payload.sub)))
console.log('按当前角色授权：' + decision(records.get(payload.sub)))
cache.set(payload.sub, records.get(payload.sub))
assert.equal(cache.get(payload.sub), 'user')
console.log('刷新缓存后授权：' + decision(cache.get(payload.sub)))

function decision(role) {
  return role === 'admin' ? '允许' : '拒绝'
}
