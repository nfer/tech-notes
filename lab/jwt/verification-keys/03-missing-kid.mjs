import assert from 'node:assert/strict'
import { createLocalJWKSet, decodeProtectedHeader, errors, exportJWK, generateKeyPair, jwtVerify, SignJWT } from 'jose'

function issue(privateKey, kid, expiration) {
  return new SignJWT({ sub: 'member-a', exp: expiration })
    .setProtectedHeader(kid ? { alg: 'RS256', kid } : { alg: 'RS256' }).sign(privateKey)
}

function verify(token, key, time = 1800000000) {
  return jwtVerify(token, key, { algorithms: ['RS256'], currentDate: new Date(time * 1000) })
}

const first = await generateKeyPair('RS256')
const second = await generateKeyPair('RS256')
const token = await issue(first.privateKey)
assert.equal(decodeProtectedHeader(token).kid, undefined)
const firstJwk = { ...await exportJWK(first.publicKey), kid: 'first' }
const secondJwk = { ...await exportJWK(second.publicKey), kid: 'second' }
const singleKey = createLocalJWKSet({ keys: [firstJwk] })
const requireKid = (header, jws) => {
  if (!header.kid) throw new errors.JWKSNoMatchingKey()
  return singleKey(header, jws)
}
await verify(await issue(first.privateKey, 'first'), requireKid)
await assert.rejects(verify(token, requireKid), { code: 'ERR_JWKS_NO_MATCHING_KEY' })
console.log('要求标识的约定：拒绝')
await verify(token, singleKey)
console.log('允许省略标识，只有一个适用公钥：接受')
await assert.rejects(verify(token, createLocalJWKSet({ keys: [firstJwk, secondJwk] })), { code: 'ERR_JWKS_MULTIPLE_MATCHING_KEYS' })
console.log('允许省略标识，有多个适用公钥：拒绝')
