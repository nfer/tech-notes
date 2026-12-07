import assert from 'node:assert/strict';

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJtZW1iZXItYSIsInJvbGUiOiJ1c2VyIiwiaWF0IjoxODAwMDAwMDAwLCJleHAiOjE4MDAwMDAxMjB9.gnTNPlTy8mr6fs0aYuOVi0coQOEm5JZ8t4-2c0alBuY';

const parts = token.split('.');
const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
const signatureBytes = Buffer.from(parts[2], 'base64url').length;

assert.equal(parts.length, 3);
assert.deepEqual(header, { alg: 'HS256', typ: 'JWT' });
assert.deepEqual(claims, { sub: 'member-a', role: 'user', iat: 1800000000, exp: 1800000120 });
assert.equal(signatureBytes, 32);

console.log('头部编码：' + parts[0]);
console.log('载荷编码：' + parts[1]);
console.log('认证码编码：' + parts[2]);
console.log('解码后头部：' + JSON.stringify(header));
console.log('解码后声明：' + JSON.stringify(claims));
console.log('认证码字节数：' + signatureBytes);
