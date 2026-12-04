import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createHmac, KeyObject, verify, constants } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sampleClaims, sampleSecret } from './fixtures.mjs';

let runStep;
before(async () => ({ runStep } = await import('./walkthrough.mjs')));
const options = () => ({ claims: sampleClaims(), secret: sampleSecret() });
const parse = (token) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
const mac = (token) => createHmac('sha256', sampleSecret()).update(token.split('.').slice(0, 2).join('.')).digest('base64url');

test('issue creates a token from independent input without modifying it', async () => {
  const input = options();
  const { observed } = await runStep('issue', input);
  assert.deepEqual(parse(observed.token), sampleClaims());
  assert.equal(observed.token.split('.')[2], mac(observed.token));
  assert.deepEqual(input, options());
});

test('decode exposes the three original segments and the 32-byte code', async () => {
  const { observed } = await runStep('decode', options());
  assert.deepEqual(observed.claims, sampleClaims());
  assert.equal(observed.signatureBytes, 32);
  assert.equal(observed.signingInput, observed.parts.slice(0, 2).join('.'));
  assert.equal(observed.parts.length, 3);
});

test('verify compares correct and genuinely different secret bytes', async () => {
  const { observed } = await runStep('verify', options());
  assert.equal(observed.correct, true);
  assert.equal(observed.wrong, false);
});

test('tamper changes the role, preserves the code and distinguishes decoding from verification', async () => {
  const { observed } = await runStep('tamper', options());
  assert.equal(observed.originalRole, 'reader');
  assert.equal(observed.changedRole, 'admin');
  assert.equal(parse(observed.changedToken).role, 'admin');
  assert.equal(observed.originalToken.split('.')[2], observed.changedToken.split('.')[2]);
  assert.notEqual(mac(observed.changedToken), observed.changedToken.split('.')[2]);
  assert.equal(observed.decoded, true);
  assert.equal(observed.originalVerified, true);
  assert.equal(observed.changedVerified, false);
});

test('reformat exposes actual JSON before and after both changes', async () => {
  const { observed } = await runStep('reformat', options());
  assert.deepEqual(JSON.parse(observed.originalJson), sampleClaims());
  assert.deepEqual(JSON.parse(observed.prettyJson), sampleClaims());
  assert.deepEqual(JSON.parse(observed.reorderedJson), sampleClaims());
  assert.notEqual(observed.originalJson, observed.prettyJson);
  assert.notEqual(observed.originalJson, observed.reorderedJson);
  assert.equal(observed.prettyVerified, false);
  assert.equal(observed.reorderedVerified, false);
});

test('keys demonstrates shared-secret issuance and independently verifiable RSA signing', async () => {
  const { observed } = await runStep('keys', options());
  assert.equal(observed.sharedVerified, true);
  assert.notEqual(parse(observed.sharedToken).sub, sampleClaims().sub);
  assert.equal(observed.sharedToken.split('.')[2], mac(observed.sharedToken));
  const [header, claims, signature] = observed.rsaToken.split('.');
  assert.equal(verify('RSA-SHA256', Buffer.from(`${header}.${claims}`), {
    key: KeyObject.from(observed.publicKey), padding: constants.RSA_PKCS1_PADDING,
  }, Buffer.from(signature, 'base64url')), true);
  assert.equal(observed.rsaVerified, true);
  assert.equal(observed.publicSigningRejected, true);
});

for (const step of ['issue', 'decode', 'verify', 'tamper', 'reformat', 'keys']) {
  test(`the ${step} command executes independently and prints a focused result`, () => {
    const cli = fileURLToPath(new URL('./walkthrough.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [cli, step], { encoding: 'utf8', timeout: 15000 });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.trim().length > 0);
    assert.ok(result.stdout.trim().split('\n').length <= 20);
    assert.doesNotMatch(result.stdout, /accepted|allowed|encodedParts|\[tamper-header\]/);
  });
}

test('the walkthrough rejects unknown steps and unexpected arguments', () => {
  const cli = fileURLToPath(new URL('./walkthrough.mjs', import.meta.url));
  for (const args of [['unknown'], ['decode', 'extra']]) {
    const result = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 15000 });
    assert.equal(result.status, 1);
  }
});

test('the whole-group human output is concise while JSON keeps the existing observations', () => {
  const cli = fileURLToPath(new URL('../observe.mjs', import.meta.url));
  const human = spawnSync(process.execPath, [cli, 'structure'], { encoding: 'utf8', timeout: 15000 });
  assert.equal(human.status, 0, human.stderr);
  assert.ok(human.stdout.trim().split('\n').length <= 20);
  assert.doesNotMatch(human.stdout, /encodedParts|令牌接受：未检查|操作授权：未检查/);
  const json = spawnSync(process.execPath, [cli, 'structure', '--json'], { encoding: 'utf8', timeout: 15000 });
  assert.equal(json.status, 0, json.stderr);
  const report = JSON.parse(json.stdout);
  assert.equal(report.length, 13);
  assert.equal(report.find((scene) => scene.id === 'tamper-role').observed.protected, false);
});
