import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { compactVerify, errors, generateKeyPair, SignJWT } from 'jose';

const claims = { sub: 'member-a', role: 'user', iat: 1800000000, exp: 1800000120 };
const secret = randomBytes(32);
const sharedClaims = { ...claims, sub: 'other-holder-subject' };
const sharedToken = await new SignJWT(sharedClaims)
  .setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).sign(secret);
const sharedResult = await compactVerify(sharedToken, secret, { algorithms: ['HS256'] });
const verifiedClaims = JSON.parse(Buffer.from(sharedResult.payload).toString('utf8'));

const { privateKey, publicKey } = await generateKeyPair('RS256', { modulusLength: 2048 });
const rsaToken = await new SignJWT(claims)
  .setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).sign(privateKey);
const rsaResult = await compactVerify(rsaToken, publicKey, { algorithms: ['RS256'] });

let publicSigningRejected = false;
try {
  await new SignJWT(claims).setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).sign(publicKey);
} catch (error) {
  if (!(error instanceof TypeError) && !(error instanceof errors.JOSEError)) throw error;
  publicSigningRejected = true;
}

assert.equal(verifiedClaims.sub, sharedClaims.sub);
assert.notEqual(verifiedClaims.sub, claims.sub);
assert.deepEqual(JSON.parse(Buffer.from(rsaResult.payload).toString('utf8')), claims);
assert.equal(publicSigningRejected, true);

console.log('共享密钥重新签发的主体：' + verifiedClaims.sub);
console.log('共享密钥重新签发后验签：通过');
console.log('私钥签发、公钥验签：通过');
console.log('仅用公钥签发：' + (publicSigningRejected ? '失败' : '成功'));
