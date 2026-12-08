import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { compactVerify, jwtVerify, SignJWT } from 'jose'

const key = randomBytes(32)
const now = 1800000000
const options = {
  algorithms: ['HS256'],
  issuer: 'urn:issuer',
  audience: 'urn:notes',
  currentDate: new Date(now * 1000),
  requiredClaims: ['iss', 'sub', 'aud', 'iat', 'exp'],
}

function issue(extra) {
  return new SignJWT({ iss: 'urn:issuer', sub: 'member-a', aud: 'urn:notes', iat: now, exp: now + 120, ...extra })
    .setProtectedHeader({ alg: 'HS256' }).sign(key)
}

const token = await issue({ iss: 'urn:other' })
await compactVerify(token, key, { algorithms: ['HS256'] })
await assert.rejects(jwtVerify(token, key, options), { code: 'ERR_JWT_CLAIM_VALIDATION_FAILED', claim: 'iss' })
console.log('验签通过，但 iss 与预期签发方不符：声明检查失败，令牌拒绝')
