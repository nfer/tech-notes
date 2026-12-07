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

const token = await issue()
const otherKey = randomBytes(32)
await jwtVerify(token, key, options)
await assert.rejects(jwtVerify(token, otherKey, options), { code: 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED' })
console.log('使用不匹配的密钥：内容保护检查失败，未进入声明检查')
const otherIssuer = await issue({ iss: 'urn:other' })
await compactVerify(otherIssuer, key, { algorithms: ['HS256'] })
await assert.rejects(jwtVerify(otherIssuer, key, options), { code: 'ERR_JWT_CLAIM_VALIDATION_FAILED', claim: 'iss' })
console.log('使用可信密钥但签发方声明不符：验签通过，iss 检查失败，拒绝')
