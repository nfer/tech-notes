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
const originalJson = Buffer.from(payload, 'base64url').toString('utf8');
const changedJson = JSON.stringify({ role: claims.role, sub: claims.sub });
const changedToken = header + '.' + Buffer.from(changedJson).toString('base64url') + '.' + signature;
const originalVerified = await verify(token, secret);
const changedVerified = await verify(changedToken, secret);

assert.deepEqual(JSON.parse(changedJson), JSON.parse(originalJson));
assert.notEqual(changedJson, originalJson);
assert.equal(changedToken.split('.')[2], signature);
assert.equal(originalVerified, true);
assert.equal(changedVerified, false);

console.log('原始 JSON：' + originalJson);
console.log('调整键顺序后：' + changedJson);
console.log('认证码：保持不变');
console.log('原令牌验签：' + (originalVerified ? '通过' : '失败'));
console.log('调整键顺序后验签：' + (changedVerified ? '通过' : '失败'));
