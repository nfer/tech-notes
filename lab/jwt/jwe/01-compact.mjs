import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { decodeProtectedHeader, EncryptJWT, jwtDecrypt } from 'jose'

const key = randomBytes(32)
const claims = { sub: 'member-a' }
const header = { alg: 'dir', enc: 'A256GCM' }
const token = await new EncryptJWT(claims).setProtectedHeader(header).encrypt(key)
const parts = token.split('.')
assert.equal(parts.length, 5)
const [, encryptedKey, iv, ciphertext, tag] = parts
const decodedHeader = decodeProtectedHeader(token)
assert.deepEqual(decodedHeader, header)
assert.equal(encryptedKey, '')

const ivBytes = Buffer.from(iv, 'base64url')
const ciphertextBytes = Buffer.from(ciphertext, 'base64url')
const tagBytes = Buffer.from(tag, 'base64url')
assert.equal(ivBytes.length, 12)
assert.equal(ciphertextBytes.length, Buffer.byteLength(JSON.stringify(claims)))
assert.equal(tagBytes.length, 16)

console.log('加密前的声明：' + JSON.stringify(claims))
console.log('点号数：' + (parts.length - 1) + '，段数：' + parts.length)
console.log('第一段（受保护的头部）：' + JSON.stringify(decodedHeader))
console.log('第二段（加密后的密钥）：' + JSON.stringify(encryptedKey))
console.log('第三段（初始向量）：' + ivBytes.length + ' 字节')
console.log('第四段（密文）：' + ciphertextBytes.length + ' 字节')
console.log('第五段（认证标签）：' + tagBytes.length + ' 字节')

const { payload } = await jwtDecrypt(token, key, {
  keyManagementAlgorithms: ['dir'],
  contentEncryptionAlgorithms: ['A256GCM'],
})
assert.deepEqual(payload, claims)
console.log('接收方解密后的声明：' + JSON.stringify(payload))
