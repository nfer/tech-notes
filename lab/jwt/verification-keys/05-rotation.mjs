import assert from 'node:assert/strict'
import { createLocalJWKSet, exportJWK, generateKeyPair, jwtVerify, SignJWT } from 'jose'

function issue(privateKey, kid, expiration) {
  return new SignJWT({ sub: 'member-a', exp: expiration })
    .setProtectedHeader(kid ? { alg: 'RS256', kid } : { alg: 'RS256' }).sign(privateKey)
}

function verify(token, key, time = 1800000000) {
  return jwtVerify(token, key, { algorithms: ['RS256'], currentDate: new Date(time * 1000) })
}

const old = await generateKeyPair('RS256')
const next = await generateKeyPair('RS256')
const oldJwk = { ...await exportJWK(old.publicKey), kid: 'old' }
const nextJwk = { ...await exportJWK(next.publicKey), kid: 'next' }
const timestamp = 1800000000
const oldToken = await issue(old.privateKey, 'old', timestamp + 120)
const oldOnly = createLocalJWKSet({ keys: [oldJwk] })
const both = createLocalJWKSet({ keys: [oldJwk, nextJwk] })
const newOnly = createLocalJWKSet({ keys: [nextJwk] })
await verify(oldToken, oldOnly, timestamp)
await verify(oldToken, both, timestamp + 60)
const nextToken = await issue(next.privateKey, 'next', timestamp + 180)
await verify(nextToken, both, timestamp + 60)
console.log('发布新公钥并切换签发后：新旧令牌均接受')
await verify(oldToken, both, timestamp + 119)
await assert.rejects(verify(oldToken, both, timestamp + 120), { code: 'ERR_JWT_EXPIRED' })
console.log('旧令牌接受期限结束：过期')
await verify(nextToken, newOnly, timestamp + 120)
console.log('移除旧公钥后：新令牌仍可接受')
const withoutExpiration = await issue(old.privateKey, 'old')
const { payload } = await verify(withoutExpiration, both, timestamp + 120)
assert.equal(payload.exp, undefined)
console.log('未提供过期时刻且无额外期限：无法由时间推算停用时刻')
