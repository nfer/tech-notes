import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { compactVerify, SignJWT } from 'jose';

const secret = randomBytes(32);
const claims = { sub: 'member-a', role: 'user' };
const originalToken = await new SignJWT(claims)
  .setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).sign(secret);
const changedClaims = { ...claims, role: 'admin' };
const reissuedToken = await new SignJWT(changedClaims)
  .setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).sign(secret);

const originalResult = await compactVerify(originalToken, secret, { algorithms: ['HS256'] });
const reissuedResult = await compactVerify(reissuedToken, secret, { algorithms: ['HS256'] });
const originalClaims = JSON.parse(Buffer.from(originalResult.payload).toString('utf8'));
const reissuedClaims = JSON.parse(Buffer.from(reissuedResult.payload).toString('utf8'));

assert.deepEqual(originalClaims, claims);
assert.deepEqual(reissuedClaims, changedClaims);
assert.notEqual(reissuedClaims.role, originalClaims.role);
assert.notEqual(reissuedToken.split('.')[2], originalToken.split('.')[2]);

console.log('原令牌角色：' + originalClaims.role);
console.log('重新签发的令牌角色：' + reissuedClaims.role);
console.log('签发密钥：同一把共享秘密密钥');
console.log('原令牌验签：通过');
console.log('重新签发的令牌验签：通过');
