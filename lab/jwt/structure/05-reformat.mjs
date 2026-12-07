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

const [header, payload, signature] = token.split('.');
const originalJson = Buffer.from(payload, 'base64url').toString('utf8');
const prettyJson = JSON.stringify(claims, null, 2);
const reorderedJson = JSON.stringify(Object.fromEntries(Object.entries(claims).reverse()));
const prettyToken = header + '.' + Buffer.from(prettyJson).toString('base64url') + '.' + signature;
const reorderedToken = header + '.' + Buffer.from(reorderedJson).toString('base64url') + '.' + signature;
const prettyVerified = await verify(prettyToken, secret);
const reorderedVerified = await verify(reorderedToken, secret);

assert.deepEqual(JSON.parse(prettyJson), JSON.parse(originalJson));
assert.deepEqual(JSON.parse(reorderedJson), JSON.parse(originalJson));
assert.notEqual(prettyJson, originalJson);
assert.notEqual(reorderedJson, originalJson);
assert.equal(prettyVerified, false);
assert.equal(reorderedVerified, false);

console.log('原始 JSON：' + originalJson);
console.log('增加空白后：\n' + prettyJson);
console.log('调整键顺序后：' + reorderedJson);
console.log('增加空白后验签：' + (prettyVerified ? '通过' : '失败'));
console.log('调整键顺序后验签：' + (reorderedVerified ? '通过' : '失败'));
