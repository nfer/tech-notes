import assert from 'node:assert/strict'
import { compactVerify, generateKeyPair, jwtVerify, SignJWT } from 'jose'

function issue(privateKey, kid, expiration) {
  return new SignJWT({ sub: 'member-a', exp: expiration })
    .setProtectedHeader(kid ? { alg: 'RS256', kid } : { alg: 'RS256' }).sign(privateKey)
}

function verify(token, key, time = 1800000000) {
  return jwtVerify(token, key, { algorithms: ['RS256'], currentDate: new Date(time * 1000) })
}

const trusted = await generateKeyPair('RS256')
const other = await generateKeyPair('RS256')
const expected = await issue(trusted.privateKey, 'trusted')
const foreign = await issue(other.privateKey, 'other')
await verify(expected, trusted.publicKey)
await compactVerify(foreign, other.publicKey, { algorithms: ['RS256'] })
await assert.rejects(verify(foreign, trusted.publicKey), { code: 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED' })
console.log('可信密钥签发：接受')
console.log('另一把公钥核对自己的签名：通过')
console.log('用预设的可信公钥验证另一枚令牌：拒绝')
