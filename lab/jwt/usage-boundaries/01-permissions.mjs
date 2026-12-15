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

const token = await issue({ sub: 'member-a' })

// 规则：成员只能读取自己的资料
function canAccess(payload, owner, operation) {
  return payload.sub === owner && operation === 'read'
}

const operationLabel = { read: '读取', update: '修改' }

for (const [owner, operation, expected] of [
  ['member-a', 'read', true],
  ['member-a', 'update', false],
  ['member-b', 'read', false],
]) {
  const { payload } = await jwtVerify(token, key, options)
  const allowed = canAccess(payload, owner, operation)
  assert.equal(allowed, expected)
  console.log(`令牌有效，主体 ${payload.sub}，${operationLabel[operation]} ${owner} 的资料：${allowed ? '允许' : '拒绝'}`)
}
