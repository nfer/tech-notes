import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { compactVerify, errors, SignJWT } from 'jose';

const claims = { sub: 'member-a', role: 'user', iat: 1800000000, exp: 1800000120 };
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

const wrongSecret = Buffer.from(secret);
wrongSecret[0] ^= 1;
const correct = await verify(token, secret);
const wrong = await verify(token, wrongSecret);

assert.equal(correct, true);
assert.equal(wrong, false);

console.log('签发密钥：密钥 A');
console.log('使用密钥 A 验签：' + (correct ? '通过' : '失败'));
console.log('使用密钥 B 验签：' + (wrong ? '通过' : '失败'));
