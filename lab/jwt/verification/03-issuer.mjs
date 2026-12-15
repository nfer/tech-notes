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

const validToken = await issue()
await jwtVerify(validToken, key, options)
console.log('预期签发方的令牌：验签通过，声明检查通过，接受')

const wrongIssuerToken = await issue({ iss: 'urn:other' })
await compactVerify(wrongIssuerToken, key, { algorithms: ['HS256'] })
await assert.rejects(jwtVerify(wrongIssuerToken, key, options), { code: 'ERR_JWT_CLAIM_VALIDATION_FAILED', claim: 'iss' })
console.log('其他签发方的令牌：验签通过，iss 不匹配，拒绝')
