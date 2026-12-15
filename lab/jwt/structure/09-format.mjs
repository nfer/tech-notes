import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { CompactSign, jwtVerify, SignJWT } from 'jose'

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
await jwtVerify(token, key, options)
const [head, payload, signature] = token.split('.')
for (const [label, input, code] of [
  ['段数不是 3（JWS）或 5（JWE）', [head, payload].join('.'), 'ERR_JWS_INVALID'],
  ['头部不是有效的 Base64URL 编码', ['%', payload, signature].join('.'), 'ERR_JWS_INVALID'],
  ['头部不是有效的 JSON', [Buffer.from('{').toString('base64url'), payload, signature].join('.'), 'ERR_JWS_INVALID'],
  ['头部 JSON 不是对象', [Buffer.from('[]').toString('base64url'), payload, signature].join('.'), 'ERR_JWS_INVALID'],
]) {
  await assert.rejects(jwtVerify(input, key, options), { code })
  console.log(label + '：拒绝解析')
}

for (const [label, body] of [['声明不是有效的 JSON', '{'], ['声明 JSON 不是对象', '[]']]) {
  const input = await new CompactSign(Buffer.from(body)).setProtectedHeader({ alg: 'HS256' }).sign(key)
  await assert.rejects(jwtVerify(input, key, options), { code: 'ERR_JWT_INVALID' })
  console.log(label + '：拒绝解析')
}
