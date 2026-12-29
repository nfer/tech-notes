import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'

const key = randomBytes(32)

const issuers = new Map([['urn:alpha', key], ['urn:beta', randomBytes(32)]])
for (const [issuer, signingKey] of issuers) {
  const token = await new SignJWT({ iss: issuer, sub: 'member-a' }).setProtectedHeader({ alg: 'HS256' }).sign(signingKey)
  const { payload } = await jwtVerify(token, signingKey, { algorithms: ['HS256'], issuer })
  assert.equal(payload.iss, issuer)
  assert.equal(payload.sub, 'member-a')
  const otherKey = [...issuers.values()].find(value => value !== signingKey)
  await assert.rejects(jwtVerify(token, otherKey, { algorithms: ['HS256'], issuer }), { code: 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED' })
  console.log('主体标识：' + payload.iss + '/' + payload.sub + '，交换密钥后拒绝')
}
