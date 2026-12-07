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
const copies = new Map([['调用者 A', token], ['调用者 B', token]])
for (const [caller, copy] of copies) {
  const { payload } = await jwtVerify(copy, key, options)
  assert.equal(payload.sub, 'member-a')
  console.log(caller + ' 提交副本：接受，主体为 ' + payload.sub)
}
copies.delete('调用者 A')
assert.equal(copies.has('调用者 A'), false)
const { payload } = await jwtVerify(copies.get('调用者 B'), key, options)
assert.equal(payload.sub, 'member-a')
console.log('A 删除本地副本后，B 提交副本：接受')
