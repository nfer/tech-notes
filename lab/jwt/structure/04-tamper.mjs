import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { compactVerify, errors, SignJWT } from 'jose';

const claims = { sub: 'member-a', role: 'user' };
const secret = randomBytes(32);
const token = await new SignJWT(claims).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).sign(secret);

async function verify(token, secret) {
  try {
    await compactVerify(token, secret, { algorithms: ['HS256'] });
    return true;
  } catch (error) {
    if (error instanceof errors.JOSEError) return false;
    throw error;
  }
}

const [header, payload, signature] = token.split('.');
const changedClaims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
changedClaims.role = 'admin';
const changedPayload = Buffer.from(JSON.stringify(changedClaims)).toString('base64url');
const changedToken = header + '.' + changedPayload + '.' + signature;
const decodedClaims = JSON.parse(Buffer.from(changedToken.split('.')[1], 'base64url').toString('utf8'));
const originalVerified = await verify(token, secret);
const changedVerified = await verify(changedToken, secret);

assert.equal(claims.role, 'user');
assert.equal(decodedClaims.role, 'admin');
assert.equal(decodedClaims.sub, claims.sub);
assert.equal(changedToken.split('.')[2], signature);
assert.equal(originalVerified, true);
assert.equal(changedVerified, false);

console.log('原载荷：' + JSON.stringify(claims));
console.log('修改后载荷：' + JSON.stringify(decodedClaims));
console.log('认证码：保持不变');
console.log('原令牌验签：' + (originalVerified ? '通过' : '失败'));
console.log('修改后令牌验签：' + (changedVerified ? '通过' : '失败'));
