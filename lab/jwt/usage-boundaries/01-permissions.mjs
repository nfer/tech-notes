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

const token = await issue({ sub: 'member-a', role: 'user' })
for (const [owner, operation, expected] of [
  ['member-a', '读取', true],
  ['member-a', '修改', false],
  ['member-b', '读取', false],
]) {
  const { payload } = await jwtVerify(token, key, options)
  const allowed = payload.sub === owner && operation === '读取'
  assert.equal(allowed, expected)
  console.log(operation + ' ' + owner + ' 的资料：令牌有效，操作' + (allowed ? '允许' : '拒绝'))
}
