import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { decodeProtectedHeader, jwtVerify, SignJWT } from 'jose'

const key = randomBytes(32)
const keys = new Map([['notes-1', key]])
for (const [kid, accepted] of [['notes-1', true], ['missing', false], ['Notes-1', false], ['archive/notes-1', false]]) {
  const token = await new SignJWT({ sub: 'member-a' }).setProtectedHeader({ alg: 'HS256', kid }).sign(key)
  const selected = keys.get(decodeProtectedHeader(token).kid)
  assert.equal(selected !== undefined, accepted)
  if (selected) await jwtVerify(token, selected, { algorithms: ['HS256'] })
  console.log('kid=' + kid + '：' + (selected ? '找到可信密钥，验签通过' : '无匹配密钥，拒绝'))
}
