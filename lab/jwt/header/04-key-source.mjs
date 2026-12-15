import assert from 'node:assert/strict'
import { createLocalJWKSet, decodeProtectedHeader, exportJWK, generateKeyPair, jwtVerify, SignJWT } from 'jose'

const { privateKey, publicKey } = await generateKeyPair('RS256')
const trustedSource = 'https://issuer.example/keys'
const mentionedSource = 'https://other.example/keys'
const keys = { keys: [{ ...await exportJWK(publicKey), kid: 'notes-1', alg: 'RS256', use: 'sig' }] }
const token = await new SignJWT({ sub: 'member-a' })
  .setProtectedHeader({ alg: 'RS256', kid: 'notes-1', jku: mentionedSource }).sign(privateKey)
const requested = []
function loadKeys(source) {
  requested.push(source)
  assert.equal(source, trustedSource)
  return createLocalJWKSet(keys)
}

const { payload } = await jwtVerify(token, loadKeys(trustedSource), { algorithms: ['RS256'] })
assert.equal(payload.sub, 'member-a')
assert.deepEqual(requested, [trustedSource])
console.log('头部附带的地址：' + decodeProtectedHeader(token).jku)
console.log('模拟加载的地址：' + requested[0])
console.log('使用预设来源的公钥：验签通过')
