import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { constants, createHmac, KeyObject, verify } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sampleClaims, sampleSecret } from './fixtures.mjs';

let runStructureScenarios;
let assertStructureScenarios;
let scenes;
before(async () => {
  ({ runStructureScenarios, assertStructureScenarios } = await import('./scenarios.mjs'));
  scenes = await runStructureScenarios({ claims: sampleClaims(), secret: sampleSecret() });
});

function scene(id) {
  const value = scenes.find((entry) => entry.id === id);
  assert.ok(value, `Missing scenario: ${id}`);
  return value;
}

function payload(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
}

function expectedMac(token) {
  const [header, claims] = token.split('.');
  return createHmac('sha256', sampleSecret()).update(`${header}.${claims}`).digest();
}

test('decoding reads claims without treating the token as accepted', () => {
  const value = scene('decode');
  assert.deepEqual(payload(value.artifacts.token), sampleClaims());
  assert.deepEqual(value.observed.claims, sampleClaims());
  assert.equal(value.observed.decoded, true);
  assert.equal(value.observed.protected, null);
  assert.equal(value.observed.accepted, null);
  assert.equal(value.observed.allowed, null);
});

test('HS256 authenticates the original encoded input and produces 32 bytes', () => {
  const value = scene('authentication-code');
  const [header, claims, signature] = value.artifacts.token.split('.');
  assert.match(header, /^[A-Za-z0-9_-]+$/);
  assert.match(claims, /^[A-Za-z0-9_-]+$/);
  assert.equal(value.observed.signingInput, `${header}.${claims}`);
  assert.equal(value.observed.signatureBytes, 32);
  assert.deepEqual(Buffer.from(signature, 'base64url'), expectedMac(value.artifacts.token));
  assert.equal(value.observed.protected, true);
});

test('correct secret verifies and a different secret fails', () => {
  assert.equal(scene('correct-key').observed.protected, true);
  assert.equal(scene('wrong-key').observed.protected, false);
  assert.equal(scene('correct-key').artifacts.token, scene('wrong-key').artifacts.token);
});

for (const [id, field, replacement] of [
  ['tamper-role', 'role', 'admin'],
  ['tamper-exp', 'exp', sampleClaims().exp + 3600],
]) {
  test(`${id} changes the claim while retaining the original authentication code`, () => {
    const value = scene(id);
    assert.deepEqual(payload(value.artifacts.token), { ...sampleClaims(), [field]: replacement });
    assert.equal(value.artifacts.token.split('.')[2], value.artifacts.originalToken.split('.')[2]);
    assert.equal(value.observed.decoded, true);
    assert.equal(value.observed.protected, false);
    assert.notDeepEqual(expectedMac(value.artifacts.token), Buffer.from(value.artifacts.token.split('.')[2], 'base64url'));
  });
}

test('a changed header is also rejected with the original authentication code', () => {
  const value = scene('tamper-header');
  const header = JSON.parse(Buffer.from(value.artifacts.token.split('.')[0], 'base64url').toString('utf8'));
  assert.equal(header.alg, 'HS256');
  assert.notEqual(header.typ, 'JWT');
  assert.equal(value.artifacts.token.split('.')[1], value.artifacts.originalToken.split('.')[1]);
  assert.equal(value.artifacts.token.split('.')[2], value.artifacts.originalToken.split('.')[2]);
  assert.equal(value.observed.protected, false);
});

test('signature tampering changes an actual decoded byte', () => {
  const value = scene('tamper-signature');
  const original = value.artifacts.originalToken.split('.');
  const changed = value.artifacts.token.split('.');
  assert.deepEqual(changed.slice(0, 2), original.slice(0, 2));
  assert.notDeepEqual(Buffer.from(changed[2], 'base64url'), Buffer.from(original[2], 'base64url'));
  assert.equal(value.observed.protected, false);
});

for (const id of ['reformat-whitespace', 'reformat-key-order']) {
  test(`${id} preserves the parsed claims but changes the protected bytes`, () => {
    const value = scene(id);
    assert.deepEqual(payload(value.artifacts.token), sampleClaims());
    assert.notEqual(value.artifacts.token.split('.')[1], value.artifacts.originalToken.split('.')[1]);
    assert.equal(value.artifacts.token.split('.')[2], value.artifacts.originalToken.split('.')[2]);
    assert.equal(value.observed.claimsEqual, true);
    assert.equal(value.observed.encodedContentChanged, true);
    assert.equal(value.observed.protected, false);
  });
}

test('another holder of a shared secret can issue a token that verifies', () => {
  const value = scene('shared-secret-holder');
  assert.equal(payload(value.artifacts.token).sub, 'other-holder-subject');
  assert.notEqual(value.artifacts.token, value.artifacts.originalToken);
  assert.deepEqual(Buffer.from(value.artifacts.token.split('.')[2], 'base64url'), expectedMac(value.artifacts.token));
  assert.equal(value.observed.protected, true);
});

test('private-key signing is independently verifiable with the public key', () => {
  const value = scene('rsa-private-sign');
  const [header, claims, signature] = value.artifacts.token.split('.');
  assert.equal(value.artifacts.publicKey.type, 'public');
  assert.deepEqual(payload(value.artifacts.token), sampleClaims());
  assert.equal(verify('RSA-SHA256', Buffer.from(`${header}.${claims}`), {
    key: KeyObject.from(value.artifacts.publicKey),
    padding: constants.RSA_PKCS1_PADDING,
  }, Buffer.from(signature, 'base64url')), true);
  assert.equal(value.observed.protected, true);
});

test('public-key-only signing fails and does not produce a signature', () => {
  const value = scene('rsa-public-sign');
  assert.equal(value.artifacts.publicKey.type, 'public');
  assert.equal(value.observed.signingRejected, true);
  assert.equal(value.observed.signatureCreated, false);
  assert.equal(value.observed.protected, null);
});

test('the observer validates every scene and detects an incorrect observed result', () => {
  assert.equal(scenes.length, 13);
  assert.doesNotThrow(() => assertStructureScenarios(scenes));
  const wrong = scenes.map((entry) => entry.id === 'tamper-role'
    ? { ...entry, observed: { ...entry.observed, protected: true } }
    : entry);
  assert.throws(() => assertStructureScenarios(wrong), assert.AssertionError);
  assert.throws(() => assertStructureScenarios(scenes.slice(1)), assert.AssertionError);
});

test('separate runs do not share mutable claims or secret buffers', async () => {
  const claims = sampleClaims();
  const secret = sampleSecret();
  const first = await runStructureScenarios({ claims, secret });
  claims.role = 'changed';
  secret.fill(0);
  first.find((entry) => entry.id === 'decode').observed.claims.sub = 'changed';
  const second = await runStructureScenarios({ claims: sampleClaims(), secret: sampleSecret() });
  assert.deepEqual(second.find((entry) => entry.id === 'decode').observed.claims, sampleClaims());
  assert.deepEqual(payload(first.find((entry) => entry.id === 'decode').artifacts.token), sampleClaims());
});

test('the CLI runs the same observations and refuses an unimplemented group', () => {
  const cli = fileURLToPath(new URL('../observe.mjs', import.meta.url));
  const run = spawnSync(process.execPath, [cli, 'structure', '--json'], { encoding: 'utf8', timeout: 15000 });
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(run.stdout);
  assert.equal(report.length, 13);
  assert.equal(report.find((entry) => entry.id === 'tamper-role').observed.protected, false);
  assert.equal(report.find((entry) => entry.id === 'rsa-public-sign').observed.signingRejected, true);
  assert.ok(report.every((entry) => entry.assertionPassed === true));
  assert.ok(report.every((entry) => !Object.hasOwn(entry, 'artifacts')));
  const unknown = spawnSync(process.execPath, [cli, 'unimplemented-group'], { encoding: 'utf8', timeout: 15000 });
  assert.notEqual(unknown.status, 0);
});
