import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { compactVerify, decodeJwt, jwtVerify, SignJWT } from 'jose'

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

for (const [label, extra, expectedError] of [
  ['目标服务的令牌', {}, undefined],
  ['其他服务的令牌', { aud: 'urn:inventory' }, { code: 'ERR_JWT_CLAIM_VALIDATION_FAILED', claim: 'aud' }],
]) {
  const token = await issue(extra)
  const decoded = decodeJwt(token)
  assert.equal(decoded.aud, extra.aud ?? 'urn:notes')
  await compactVerify(token, key, { algorithms: ['HS256'] })
  if (expectedError) await assert.rejects(jwtVerify(token, key, options), expectedError)
  else await jwtVerify(token, key, options)
  const result = expectedError ? 'aud 不匹配，拒绝' : '声明检查通过，接受'
  console.log(label + '：解码读到 ' + decoded.aud + '，验签通过，' + result)
}
