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

const token = await issue({ exp: undefined })
assert.equal(await accepted(token, 61), true)
console.log('未设置接受期限，签发后 61 秒：接受')
for (const [time, expected] of [[-1, false], [60, true], [61, false]]) {
  const result = await accepted(token, time, { maxTokenAge: 60 })
  assert.equal(result, expected)
  console.log('最大年龄 60 秒，签发后 ' + time + ' 秒：' + (result ? '接受' : '拒绝'))
}
