import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'

const key = randomBytes(32)
const now = 1800000000

function issue(extra) {
  return new SignJWT({ sub: 'member-a', iat: now, exp: now + 120, ...extra })
    .setProtectedHeader({ alg: 'HS256' }).sign(key)
}

function options(offset) {
  return { algorithms: ['HS256'], currentDate: new Date((now + offset) * 1000) }
}

for (const exp of [String(now + 120), null, {}]) {
  const token = await issue({ exp })
  await assert.rejects(jwtVerify(token, key, options(0)), { claim: 'exp', code: 'ERR_JWT_CLAIM_VALIDATION_FAILED' })
  console.log('exp=' + JSON.stringify(exp) + '：类型错误')
}

const maxLifetime = 300
const token = await issue({ exp: (now + 120) * 1000 })
const { payload } = await jwtVerify(token, key, options(0))
const lifetime = payload.exp - payload.iat
assert.ok(lifetime > maxLifetime)
console.log('误填毫秒值：基础校验通过，签发到过期的跨度 ' + lifetime + ' 秒')
console.log('跨度超过上限 ' + maxLifetime + ' 秒：拒绝')
