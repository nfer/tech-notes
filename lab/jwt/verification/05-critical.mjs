import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { compactVerify, SignJWT } from 'jose'

const key = randomBytes(32)

const token = await new SignJWT({ sub: 'member-a' })
  .setProtectedHeader({ alg: 'HS256', crit: ['lab-context'], 'lab-context': true })
  .sign(key, { crit: { 'lab-context': true } })
const verified = await compactVerify(token, key, { algorithms: ['HS256'], crit: { 'lab-context': true } })
assert.equal(verified.protectedHeader['lab-context'], true)
await assert.rejects(compactVerify(token, key, { algorithms: ['HS256'] }), { code: 'ERR_JOSE_NOT_SUPPORTED' })
console.log('令牌要求处理 lab-context 扩展：')
console.log('支持该扩展的验证方：验签与关键扩展检查通过')
console.log('未配置该扩展的验证方：拒绝')
