import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { compactVerify, errors, generateKeyPair, SignJWT } from 'jose';

const encode = (value) => Buffer.from(value).toString('base64url');
const defaultClaims = Object.freeze({ sub: 'member-a', role: 'user', iat: 1800000000, exp: 1800000120 });
const steps = ['issue', 'decode', 'verify', 'tamper', 'reformat', 'keys'];

export function createExample(options = {}) {
  const claims = structuredClone(options.claims ?? defaultClaims);
  const secret = new Uint8Array(options.secret ?? randomBytes(32));
  const header = { alg: 'HS256', typ: 'JWT' };
  const signingInput = `${encode(JSON.stringify(header))}.${encode(JSON.stringify(claims))}`;
  const signature = createHmac('sha256', secret).update(signingInput).digest('base64url');
  const token = `${signingInput}.${signature}`;
  return { claims, secret, header, token };
}

export function readExample(token) {
  const parts = token.split('.');
  const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
  const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  const signatureBytes = Buffer.from(parts[2], 'base64url').length;
  return { parts, header, claims, signatureBytes, signingInput: `${parts[0]}.${parts[1]}` };
}

export async function checkSignature(token, key, algorithm = 'HS256') {
  try {
    await compactVerify(token, key, { algorithms: [algorithm] });
    return true;
  } catch (error) {
    if (error instanceof errors.JOSEError) return false;
    throw error;
  }
}

export async function changeRole(example) {
  const [header, payload, signature] = example.token.split('.');
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  claims.role = 'admin';
  const changedToken = `${header}.${encode(JSON.stringify(claims))}.${signature}`;
  const changedClaims = readExample(changedToken).claims;
  return {
    originalToken: example.token, changedToken,
    originalRole: example.claims.role, changedRole: changedClaims.role, decoded: true,
    originalVerified: await checkSignature(example.token, example.secret),
    changedVerified: await checkSignature(changedToken, example.secret),
  };
}

export async function changeFormatting(example) {
  const [header, payload, signature] = example.token.split('.');
  const originalJson = Buffer.from(payload, 'base64url').toString('utf8');
  const claims = JSON.parse(originalJson);
  const prettyJson = JSON.stringify(claims, null, 2);
  const reorderedJson = JSON.stringify(Object.fromEntries(Object.entries(claims).reverse()));
  const prettyToken = `${header}.${encode(prettyJson)}.${signature}`;
  const reorderedToken = `${header}.${encode(reorderedJson)}.${signature}`;
  assert.deepEqual(JSON.parse(prettyJson), claims);
  assert.deepEqual(JSON.parse(reorderedJson), claims);
  assert.notEqual(prettyJson, originalJson);
  assert.notEqual(reorderedJson, originalJson);
  return {
    originalJson, prettyJson, reorderedJson,
    prettyVerified: await checkSignature(prettyToken, example.secret),
    reorderedVerified: await checkSignature(reorderedToken, example.secret),
  };
}

export async function compareKeys(example) {
  const sharedClaims = { ...example.claims, sub: 'other-holder-subject' };
  const sharedToken = await new SignJWT(sharedClaims)
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).sign(example.secret);
  const sharedVerified = await checkSignature(sharedToken, example.secret);
  const { privateKey, publicKey } = await generateKeyPair('RS256', { modulusLength: 2048 });
  const rsaToken = await new SignJWT(example.claims)
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).sign(privateKey);
  const rsaVerified = await checkSignature(rsaToken, publicKey, 'RS256');
  let publicSigningRejected = false;
  try {
    await new SignJWT(example.claims).setProtectedHeader({ alg: 'RS256', typ: 'JWT' }).sign(publicKey);
  } catch (error) {
    if (!(error instanceof TypeError) && !(error instanceof errors.JOSEError)) throw error;
    publicSigningRejected = true;
  }
  return { sharedToken, sharedVerified, rsaToken, publicKey, rsaVerified, publicSigningRejected };
}

const resultWord = (value) => value ? '通过' : '失败';

export async function runStep(step, options = {}) {
  if (!steps.includes(step)) throw new Error(`步骤应为：${steps.join('、')}`);
  const example = createExample(options);
  let observed;
  let lines;
  if (step === 'issue') {
    observed = { header: example.header, claims: example.claims, token: example.token };
    lines = [`头部：${JSON.stringify(observed.header)}`, `声明：${JSON.stringify(observed.claims)}`, `令牌：${observed.token}`];
  } else if (step === 'decode') {
    observed = readExample(example.token);
    assert.equal(observed.parts.length, 3);
    assert.equal(observed.signatureBytes, 32);
    lines = [
      `头部编码：${observed.parts[0]}`, `载荷编码：${observed.parts[1]}`, `认证码编码：${observed.parts[2]}`,
      `解码后头部：${JSON.stringify(observed.header)}`, `解码后声明：${JSON.stringify(observed.claims)}`,
      `认证码字节数：${observed.signatureBytes}`,
    ];
  } else if (step === 'verify') {
    const wrongSecret = new Uint8Array(example.secret);
    wrongSecret[0] ^= 1;
    observed = { correct: await checkSignature(example.token, example.secret), wrong: await checkSignature(example.token, wrongSecret) };
    assert.equal(observed.correct, true);
    assert.equal(observed.wrong, false);
    lines = [`正确密钥验签：${resultWord(observed.correct)}`, `错误密钥验签：${resultWord(observed.wrong)}`];
  } else if (step === 'tamper') {
    observed = await changeRole(example);
    assert.notEqual(observed.originalRole, observed.changedRole);
    assert.equal(observed.originalVerified, true);
    assert.equal(observed.changedVerified, false);
    assert.equal(observed.originalToken.split('.')[2], observed.changedToken.split('.')[2]);
    lines = [
      `原角色：${observed.originalRole}`, `修改后角色：${observed.changedRole}`, '原认证码：保留',
      `解码：${observed.decoded ? '成功' : '失败'}`, `原令牌验签：${resultWord(observed.originalVerified)}`,
      `修改后令牌验签：${resultWord(observed.changedVerified)}`,
    ];
  } else if (step === 'reformat') {
    observed = await changeFormatting(example);
    assert.equal(observed.prettyVerified, false);
    assert.equal(observed.reorderedVerified, false);
    lines = [
      `原始 JSON：${observed.originalJson}`, `增加空白后：\n${observed.prettyJson}`,
      `调整键顺序后：${observed.reorderedJson}`, `增加空白后验签：${resultWord(observed.prettyVerified)}`,
      `调整键顺序后验签：${resultWord(observed.reorderedVerified)}`,
    ];
  } else {
    observed = await compareKeys(example);
    assert.notEqual(readExample(observed.sharedToken).claims.sub, example.claims.sub);
    assert.equal(observed.sharedVerified, true);
    assert.equal(observed.rsaVerified, true);
    assert.equal(observed.publicSigningRejected, true);
    lines = [
      `共享密钥重新签发的主体：${readExample(observed.sharedToken).claims.sub}`,
      `共享密钥重新签发后验签：${resultWord(observed.sharedVerified)}`,
      `私钥签发、公钥验签：${resultWord(observed.rsaVerified)}`,
      `仅用公钥签发：${observed.publicSigningRejected ? '失败' : '成功'}`,
    ];
  }
  return { step, observed, lines };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) throw new Error(`用法：node structure/walkthrough.mjs <${steps.join('|')}>`);
    const result = await runStep(process.argv[2]);
    console.log(result.lines.join('\n'));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
