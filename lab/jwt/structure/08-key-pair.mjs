import assert from 'node:assert/strict';
import { compactVerify, errors, generateKeyPair, SignJWT } from 'jose';

const claims = { sub: 'member-a', role: 'user' };
const { privateKey, publicKey } = await generateKeyPair('RS256', { modulusLength: 2048 });
const token = await new SignJWT(claims)
  .setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).sign(privateKey);
const result = await compactVerify(token, publicKey, { algorithms: ['RS256'] });

let publicSigningRejected = false;
try {
  await new SignJWT(claims).setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).sign(publicKey);
} catch (error) {
  if (!(error instanceof TypeError) && !(error instanceof errors.JOSEError)) throw error;
  publicSigningRejected = true;
}

assert.deepEqual(JSON.parse(Buffer.from(result.payload).toString('utf8')), claims);
assert.equal(publicSigningRejected, true);

console.log('使用私钥签发：成功');
console.log('使用公钥验签：通过');
console.log('尝试使用公钥签发：' + (publicSigningRejected ? '失败' : '成功'));
