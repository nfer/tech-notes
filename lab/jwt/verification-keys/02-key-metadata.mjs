import assert from 'node:assert/strict'
import { createLocalJWKSet, exportJWK, generateKeyPair, jwtVerify, SignJWT } from 'jose'

function issue(privateKey, kid, expiration) {
  return new SignJWT({ sub: 'member-a', exp: expiration })
    .setProtectedHeader(kid ? { alg: 'RS256', kid } : { alg: 'RS256' }).sign(privateKey)
}

function verify(token, key, time = 1800000000) {
  return jwtVerify(token, key, { algorithms: ['RS256'], currentDate: new Date(time * 1000) })
}

const { privateKey, publicKey } = await generateKeyPair('RS256')
const token = await issue(privateKey, 'notes')
const base = { ...await exportJWK(publicKey), kid: 'notes' }
for (const [label, fields, accepted] of [
  ['只有公钥材料与标识', {}, true],
  ['用途匹配', { alg: 'RS256', use: 'sig', key_ops: ['verify'] }, true],
  ['密钥类型不符', { kty: 'EC' }, false],
  ['算法不符', { alg: 'RS512' }, false],
  ['用途不符', { use: 'enc' }, false],
  ['操作不符', { key_ops: ['encrypt'] }, false],
]) {
  const keys = createLocalJWKSet({ keys: [{ ...base, ...fields }] })
  if (accepted) {
    await verify(token, keys)
    console.log(label + '：接受')
  } else {
    await assert.rejects(verify(token, keys), { code: 'ERR_JWKS_NO_MATCHING_KEY' })
    console.log(label + '：拒绝（筛选不匹配）')
  }
}

const { n, ...incomplete } = base
assert.equal(typeof n, 'string')
await assert.rejects(verify(token, createLocalJWKSet({ keys: [incomplete] })), { name: 'DataError' })
console.log('缺少 RSA 模数：拒绝（导入失败）')
