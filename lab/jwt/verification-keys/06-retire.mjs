import assert from 'node:assert/strict'
import { createLocalJWKSet, errors, exportJWK, generateKeyPair, jwtVerify, SignJWT } from 'jose'

function issue(privateKey, kid, expiration) {
  return new SignJWT({ sub: 'member-a', exp: expiration })
    .setProtectedHeader(kid ? { alg: 'RS256', kid } : { alg: 'RS256' }).sign(privateKey)
}

function verify(token, key, time = 1800000000) {
  return jwtVerify(token, key, { algorithms: ['RS256'], currentDate: new Date(time * 1000) })
}

const old = await generateKeyPair('RS256')
const next = await generateKeyPair('RS256')
const oldToken = await issue(old.privateKey, 'old', 1800000120)
const cached = createLocalJWKSet({ keys: [{ ...await exportJWK(old.publicKey), kid: 'old' }] })
const refreshed = createLocalJWKSet({ keys: [{ ...await exportJWK(next.publicKey), kid: 'next' }] })
await verify(oldToken, cached, 1800000001)
await assert.rejects(verify(oldToken, refreshed, 1800000001), { code: 'ERR_JWKS_NO_MATCHING_KEY' })
console.log('从来源移除旧公钥后：旧缓存接受，刷新后的集合拒绝')
const disabled = new Set(['old'])
const resolve = (header, jws) => {
  if (disabled.has(header.kid)) throw new errors.JWKSNoMatchingKey()
  return cached(header, jws)
}
await assert.rejects(verify(oldToken, resolve, 1800000001), { code: 'ERR_JWKS_NO_MATCHING_KEY' })
console.log('缓存仍有旧公钥，但停用状态已生效：拒绝未过期的旧令牌')
