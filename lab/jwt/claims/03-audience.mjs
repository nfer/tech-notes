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

async function accepted(token) {
  let basePassed = false
  try {
    const { payload: { aud } } = await jwtVerify(token, key, { ...options(0), audience: 'urn:notes' })
    basePassed = true
    const strict = typeof aud === 'string' || (Array.isArray(aud) && aud.every(item => typeof item === 'string'))
    return { verdict: strict, basePassed }
  } catch (error) {
    if (error instanceof errors.JWTClaimValidationFailed || error instanceof errors.JWTExpired) return { verdict: false, basePassed }
    throw error
  }
}

for (const [aud, expected] of [
  ['urn:notes', true], [['urn:other', 'urn:notes'], true], [['urn:other'], false],
  [['urn:notes', 7], false], ['urn:Notes', false], ['urn:notes-extra', false], [undefined, false],
]) {
  const token = await issue({ aud })
  const { verdict, basePassed } = await accepted(token)
  assert.equal(verdict, expected)
  const note = basePassed && !verdict ? '（基础检查通过，额外规则拒绝）' : ''
  console.log('aud=' + (JSON.stringify(aud) ?? '缺失') + '：' + (verdict ? '接受' : '拒绝') + note)
}
