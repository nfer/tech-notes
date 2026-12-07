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

for (const [field, offset, expected] of [['exp', -4, true], ['exp', -5, false], ['nbf', 4, true], ['nbf', 5, true]]) {
  const token = await issue({ [field]: now + offset })
  const result = await accepted(token, 0, { clockTolerance: 5 })
  assert.equal(result, expected)
  console.log(field + ' 距验证时刻 ' + offset + ' 秒：' + (result ? '接受' : '拒绝'))
}
assert.equal(await accepted(await issue({ nbf: now + 6 }), 0, { clockTolerance: 5 }), false)
console.log('nbf 距验证时刻 6 秒：拒绝')
