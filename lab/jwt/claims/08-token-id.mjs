import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'

const key = randomBytes(32)
const now = 1800000000

function issue(extra) {
  return new SignJWT({ sub: 'member-a', iat: now, exp: now + 120, ...extra })
    .setProtectedHeader({ alg: 'HS256' }).sign(key)
}

function options(offset) {
  return { algorithms: ['HS256'], currentDate: new Date((now + offset) * 1000) }
}

const token = await issue({ jti: 'sample-1' })
for (const attempt of [1, 2]) {
  const { payload } = await jwtVerify(token, key, options(0))
  assert.equal(payload.jti, 'sample-1')
  console.log('第 ' + attempt + ' 次验证 jti=' + payload.jti + '：接受')
}
