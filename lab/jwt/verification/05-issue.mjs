import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'

const key = randomBytes(32)
const now = 1800000000
const options = {
  algorithms: ['HS256'],
  issuer: 'urn:issuer',
  audience: 'urn:notes',
  currentDate: new Date(now * 1000),
  requiredClaims: ['iss', 'sub', 'aud', 'iat', 'exp'],
}

function issue(extra) {
  return new SignJWT({ iss: 'urn:issuer', sub: 'member-a', aud: 'urn:notes', iat: now, exp: now + 120, ...extra })
    .setProtectedHeader({ alg: 'HS256' }).sign(key)
}

const requestedRole = 'admin'
const verifiedMember = { sub: 'member-a', role: 'user' }
const token = await issue(verifiedMember)
const { payload } = await jwtVerify(token, key, options)
assert.equal(payload.sub, verifiedMember.sub)
assert.equal(payload.role, 'user')
console.log('[输入] 请求中的角色：' + requestedRole)
console.log('[核实] 主体记录中的角色：' + verifiedMember.role)
console.log('[签发] 令牌中的角色：' + verifiedMember.role)
console.log('[验证] 验证后读到的角色：' + payload.role)
