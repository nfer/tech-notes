import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'

const key = randomBytes(32)
for (const [typ, accepted] of [['notes+jwt', true], ['other+jwt', false], [undefined, false]]) {
  const token = await new SignJWT({ sub: 'member-a' })
    .setProtectedHeader(typ ? { alg: 'HS256', typ } : { alg: 'HS256' }).sign(key)
  const common = { algorithms: ['HS256'] }
  await jwtVerify(token, key, common)
  const required = jwtVerify(token, key, { ...common, typ: 'notes+jwt' })
  if (accepted) await required
  else await assert.rejects(required, { code: 'ERR_JWT_CLAIM_VALIDATION_FAILED', claim: 'typ' })
  console.log('类型 ' + (typ ?? '缺失') + '：要求 notes+jwt 时' + (accepted ? '接受' : '拒绝') + '，未要求类型时接受')
}
