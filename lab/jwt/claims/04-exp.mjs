import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { errors, jwtVerify, SignJWT } from 'jose'

const key = randomBytes(32)
const now = 1800000000

function issue(extra) {
  return new SignJWT({ sub: 'member-a', iat: now, exp: now + 120, ...extra })
    .setProtectedHeader({ alg: 'HS256' }).sign(key)
}

function options(offset) {
  return { algorithms: ['HS256'], currentDate: new Date((now + offset) * 1000) }
}

async function accepted(token, offset, extra) {
  try {
    await jwtVerify(token, key, { ...options(offset), ...extra })
    return true
  } catch (error) {
    if (error instanceof errors.JWTClaimValidationFailed || error instanceof errors.JWTExpired) return false
    throw error
  }
}

const token = await issue({ exp: now + 10.5 })
for (const [time, expected] of [[9, true], [10, true], [11, false]]) {
  const result = await accepted(token, time)
  assert.equal(result, expected)
  console.log('签发后 ' + time + ' 秒：' + (result ? '接受' : '过期'))
}

const whole = await issue({ exp: now + 10 })
assert.equal(await accepted(whole, 10), false)
console.log('exp 为整数且等于验证时刻：过期')
