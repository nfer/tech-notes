import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { compactVerify } from 'jose';

const claims = { sub: 'member-a', role: 'user', iat: 1800000000, exp: 1800000120 };
const secret = randomBytes(32);
const header = { alg: 'HS256', typ: 'JWT' };
const encode = (text) => Buffer.from(text).toString('base64url');

const signingInput = encode(JSON.stringify(header)) + '.' + encode(JSON.stringify(claims));
const signature = createHmac('sha256', secret).update(signingInput).digest('base64url');
const token = signingInput + '.' + signature;

const verified = await compactVerify(token, secret, { algorithms: ['HS256'] });
assert.deepEqual(verified.protectedHeader, header);
assert.deepEqual(JSON.parse(Buffer.from(verified.payload).toString('utf8')), claims);

console.log('头部：' + JSON.stringify(header));
console.log('声明：' + JSON.stringify(claims));
console.log('令牌：' + token);
