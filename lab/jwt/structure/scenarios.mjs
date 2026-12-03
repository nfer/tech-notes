import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { randomBytes } from 'node:crypto';
import { compactVerify, errors, generateKeyPair, SignJWT } from 'jose';
import { b64u, b64uJson, decode, hmacSign } from '../lib/jwt.mjs';

const defaultClaims = Object.freeze({
  sub: 'member-a',
  role: 'user',
  iat: 1_800_000_000,
  exp: 1_800_000_120,
});

function mint(claims, secret, header = { alg: 'HS256', typ: 'JWT' }) {
  const input = `${b64uJson(header)}.${b64uJson(claims)}`;
  return `${input}.${hmacSign(input, secret)}`;
}

async function verifyProtection(token, key, algorithm) {
  try {
    await compactVerify(token, key, { algorithms: [algorithm] });
    return true;
  } catch (error) {
    if (error instanceof errors.JOSEError) return false;
    throw error;
  }
}

function observation(protectedResult, details = {}) {
  return { decoded: true, protected: protectedResult, accepted: null, allowed: null, ...details };
}

// 每次运行复制输入并生成独立密钥，不读取实际时间或保留可变全局状态。
export async function runStructureScenarios(options = {}) {
  const claims = structuredClone(options.claims ?? defaultClaims);
  const secret = new Uint8Array(options.secret ?? randomBytes(32));
  const token = mint(claims, secret);
  const { parts, header, payload } = decode(token);
  const policy = '只观察解码与 HS256 内容保护；未检查声明有效性和业务权限。';
  const scenes = [];
  function add(id, title, change, observed, artifacts, scenePolicy = policy) {
    if (artifacts.token) {
      decode(artifacts.token);
      observed.decoded = true;
    }
    scenes.push({ id, title, change, policy: scenePolicy, observed, artifacts });
  }

  add('decode', '不提供密钥读取内容', '解码头部与声明，不调用验签。',
    observation(null, { encodedParts: [...parts], header, claims: payload }), { token });
  add('authentication-code', '观察认证码与签名输入', '手写计算认证码，再由协议库核验。',
    observation(await verifyProtection(token, secret, 'HS256'), {
      signingInput: `${parts[0]}.${parts[1]}`,
      encodedSignature: parts[2],
      signatureBytes: Buffer.from(parts[2], 'base64url').length,
    }), { token });
  add('correct-key', '使用正确秘密密钥', '令牌内容不变。',
    observation(await verifyProtection(token, secret, 'HS256')), { token });
  const wrongSecret = new Uint8Array(secret);
  wrongSecret[0] ^= 1;
  add('wrong-key', '使用错误秘密密钥', '只改变验证密钥的一个字节。',
    observation(await verifyProtection(token, wrongSecret, 'HS256')), { token });

  const modifications = [
    ['tamper-header', '修改头部', '只将类型改为其他值，算法仍为 HS256。',
      `${b64uJson({ ...header, typ: 'changed-type' })}.${parts[1]}.${parts[2]}`],
    ['tamper-role', '修改角色', '只将角色改为 admin，保留原认证码。',
      `${parts[0]}.${b64uJson({ ...claims, role: 'admin' })}.${parts[2]}`],
    ['tamper-exp', '修改过期时刻', '只将过期时刻增加 3600 秒，保留原认证码。',
      `${parts[0]}.${b64uJson({ ...claims, exp: claims.exp + 3600 })}.${parts[2]}`],
  ];
  for (const [id, title, change, changedToken] of modifications) {
    add(id, title, change, observation(await verifyProtection(changedToken, secret, 'HS256'), {
      header: decode(changedToken).header,
      claims: decode(changedToken).payload,
    }), { token: changedToken, originalToken: token });
  }

  const changedSignature = Buffer.from(parts[2], 'base64url');
  changedSignature[0] ^= 1;
  const signatureToken = `${parts[0]}.${parts[1]}.${b64u(changedSignature)}`;
  add('tamper-signature', '修改认证码字节', '只翻转认证码中一个字节的最低位。',
    observation(await verifyProtection(signatureToken, secret, 'HS256')),
    { token: signatureToken, originalToken: token });

  for (const [id, title, json] of [
    ['reformat-whitespace', '只改变 JSON 空白', JSON.stringify(claims, null, 2)],
    ['reformat-key-order', '只改变 JSON 键顺序', JSON.stringify(Object.fromEntries(Object.entries(claims).reverse()))],
  ]) {
    const changedToken = `${parts[0]}.${b64u(json)}.${parts[2]}`;
    add(id, title, '保持声明含义和原认证码，只改变编码前的 JSON 表达。',
      observation(await verifyProtection(changedToken, secret, 'HS256'), {
        claimsEqual: isDeepStrictEqual(decode(changedToken).payload, claims),
        encodedContentChanged: changedToken.split('.')[1] !== parts[1],
      }), { token: changedToken, originalToken: token });
  }

  const otherToken = await new SignJWT({ ...claims, sub: 'other-holder-subject' })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).sign(new Uint8Array(secret));
  add('shared-secret-holder', '另一持有者生成认证码', '使用同一秘密密钥，为不同主体生成新令牌。',
    observation(await verifyProtection(otherToken, secret, 'HS256'), {
      claims: decode(otherToken).payload,
    }), { token: otherToken, originalToken: token });

  const { privateKey, publicKey } = await generateKeyPair('RS256', { modulusLength: 2048 });
  const rsaPolicy = '只观察 RS256 签名与公私钥能力；未检查声明有效性和业务权限。';
  const rsaToken = await new SignJWT(claims).setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).sign(privateKey);
  add('rsa-private-sign', '私钥签发、公钥验证', '改用独立的 RSA 密钥对。',
    observation(await verifyProtection(rsaToken, publicKey, 'RS256'), {
      signingKeyType: privateKey.type,
      verificationKeyType: publicKey.type,
    }), { token: rsaToken, publicKey }, rsaPolicy);

  let publicToken;
  let signingRejected = false;
  try {
    publicToken = await new SignJWT(claims).setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).sign(publicKey);
  } catch (error) {
    if (!(error instanceof TypeError) && !(error instanceof errors.JOSEError)) throw error;
    signingRejected = true;
  }
  add('rsa-public-sign', '仅用公钥尝试签发', '不提供私钥，实际调用签发操作。',
    observation(null, {
      decoded: null,
      signingKeyType: publicKey.type,
      signingRejected,
      signatureCreated: publicToken !== undefined,
    }), { publicKey }, rsaPolicy);
  return scenes;
}

// 观察入口也执行断言，错误结果不能仅打印后以成功退出。
export function assertStructureScenarios(scenes) {
  const expectedProtection = new Map([
    ['decode', null], ['authentication-code', true], ['correct-key', true], ['wrong-key', false],
    ['tamper-header', false], ['tamper-role', false], ['tamper-exp', false], ['tamper-signature', false],
    ['reformat-whitespace', false], ['reformat-key-order', false], ['shared-secret-holder', true],
    ['rsa-private-sign', true], ['rsa-public-sign', null],
  ]);
  assert.equal(scenes.length, expectedProtection.size);
  assert.equal(new Set(scenes.map((scene) => scene.id)).size, expectedProtection.size);
  for (const scene of scenes) {
    assert.ok(expectedProtection.has(scene.id), `Unknown scenario: ${scene.id}`);
    assert.equal(scene.observed.protected, expectedProtection.get(scene.id), scene.id);
    assert.equal(scene.observed.decoded, scene.id === 'rsa-public-sign' ? null : true, scene.id);
    assert.equal(scene.observed.accepted, null, scene.id);
    assert.equal(scene.observed.allowed, null, scene.id);
    if (scene.id === 'decode') {
      assert.deepEqual(scene.observed.claims, decode(scene.artifacts.token).payload);
    }
    if (scene.id === 'authentication-code') {
      const [header, claims, signature] = scene.artifacts.token.split('.');
      assert.equal(scene.observed.signingInput, `${header}.${claims}`);
      assert.equal(scene.observed.signatureBytes, 32);
      assert.equal(Buffer.from(signature, 'base64url').length, 32);
    }
    if (scene.id.startsWith('tamper-') || scene.id.startsWith('reformat-')) {
      assert.notEqual(scene.artifacts.token, scene.artifacts.originalToken, scene.id);
      const original = scene.artifacts.originalToken.split('.');
      const changed = scene.artifacts.token.split('.');
      if (scene.id !== 'tamper-signature') assert.equal(changed[2], original[2]);
      if (scene.id.startsWith('reformat-')) {
        assert.equal(scene.observed.claimsEqual, true);
        assert.equal(scene.observed.encodedContentChanged, true);
        assert.deepEqual(decode(scene.artifacts.token).payload, decode(scene.artifacts.originalToken).payload);
      }
    }
    if (scene.id === 'shared-secret-holder') {
      assert.notEqual(scene.artifacts.token, scene.artifacts.originalToken);
      assert.notEqual(decode(scene.artifacts.token).payload.sub, decode(scene.artifacts.originalToken).payload.sub);
    }
    if (scene.id === 'rsa-private-sign') {
      assert.equal(scene.observed.signingKeyType, 'private');
      assert.equal(scene.observed.verificationKeyType, 'public');
    }
    if (scene.id === 'rsa-public-sign') {
      assert.equal(scene.observed.signingKeyType, 'public');
      assert.equal(scene.observed.signingRejected, true);
      assert.equal(scene.observed.signatureCreated, false);
    }
  }
}
