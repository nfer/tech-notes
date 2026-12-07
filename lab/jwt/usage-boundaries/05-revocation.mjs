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

const tokens = await Promise.all(['a', 'b'].map(jti => issue({ sub: 'member-a', jti })))
const revoked = new Set(['a'])
for (const enabled of [false, true]) {
  for (const [index, token] of tokens.entries()) {
    const { payload } = await jwtVerify(token, key, options)
    const accepted = !enabled || !revoked.has(payload.jti)
    assert.equal(accepted, !enabled || index === 1)
    console.log((enabled ? '启用' : '关闭') + '名单，令牌 ' + payload.jti + '：' + (accepted ? '接受' : '拒绝'))
  }
}
