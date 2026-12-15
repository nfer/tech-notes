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
    const rejected = enabled && revoked.has(payload.jti)
    assert.equal(rejected, enabled && index === 0)
    console.log((enabled ? '启用' : '关闭') + '名单，令牌 ' + payload.jti + '：' + (rejected ? '名单拒绝' : '接受'))
  }
}
// 名单检查在验签之后：签名无效且标识已在名单中的令牌，仍在验签阶段被拒绝
const tampered = tokens[0].slice(0, tokens[0].lastIndexOf('.')) + '.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
await assert.rejects(jwtVerify(tampered, key, options), { code: 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED' })
console.log('启用名单，签名被改坏的令牌 a：验签失败，拒绝')
