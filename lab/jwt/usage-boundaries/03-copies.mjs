import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'

const key = randomBytes(32)
const now = 1800000000
const options = { algorithms: ['HS256'], issuer: 'urn:issuer', audience: 'urn:notes', currentDate: new Date(now * 1000) }

function issue(claims, expiration = now + 120) {
  return new SignJWT(claims).setProtectedHeader({ alg: 'HS256' })
    .setIssuer(options.issuer).setAudience(options.audience).setIssuedAt(now).setExpirationTime(expiration).sign(key)
}

const token = await issue({ sub: 'member-a' })
// Bearer 用法下，同一枚令牌可以出现在多个持有者手里，验证方只检查令牌本身
const callerLabel = { 'caller-a': '调用者 A', 'caller-b': '调用者 B' }
const copies = new Map([['caller-a', token], ['caller-b', token]])
for (const [caller, copy] of copies) {
  const { payload } = await jwtVerify(copy, key, options)
  assert.equal(payload.sub, 'member-a')
  console.log(callerLabel[caller] + ' 提交副本：接受，主体为 ' + payload.sub)
}
assert.equal(copies.get('caller-a'), copies.get('caller-b'))
console.log('两份副本内容相同：验证方无法区分提交者')
copies.delete('caller-a')
assert.equal(copies.has('caller-a'), false)
const { payload } = await jwtVerify(copies.get('caller-b'), key, options)
assert.equal(payload.sub, 'member-a')
console.log('A 删除本地副本后，B 提交副本：接受')
