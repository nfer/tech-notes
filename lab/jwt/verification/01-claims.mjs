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
console.log('完整声明且时间有效：验签通过，声明检查通过，接受')

for (const claim of options.requiredClaims) {
  const token = await issue({ [claim]: undefined })
  await compactVerify(token, key, { algorithms: ['HS256'] })
  await assert.rejects(jwtVerify(token, key, options), { code: 'ERR_JWT_CLAIM_VALIDATION_FAILED', claim })
  console.log('缺少 ' + claim + '：验签通过，声明检查失败，拒绝')
}

for (const [label, extra, error] of [
  ['exp 到达过期时刻', { exp: now }, { code: 'ERR_JWT_EXPIRED', claim: 'exp' }],
  ['nbf 尚未到达生效时刻', { nbf: now + 1 }, { code: 'ERR_JWT_CLAIM_VALIDATION_FAILED', claim: 'nbf' }],
]) {
  const token = await issue(extra)
  await compactVerify(token, key, { algorithms: ['HS256'] })
  await assert.rejects(jwtVerify(token, key, options), error)
  console.log(label + '：验签通过，时间检查失败，拒绝')
}
