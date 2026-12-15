import assert from 'node:assert/strict'
import { createLocalJWKSet, decodeProtectedHeader, errors, exportJWK, generateKeyPair, jwtVerify, SignJWT } from 'jose'

function issue(privateKey, kid, expiration) {
  return new SignJWT({ sub: 'member-a', exp: expiration })
    .setProtectedHeader(kid ? { alg: 'RS256', kid } : { alg: 'RS256' }).sign(privateKey)
}

function verify(token, key, time = 1800000000) {
  return jwtVerify(token, key, { algorithms: ['RS256'], currentDate: new Date(time * 1000) })
}

const old = await generateKeyPair('RS256')
const next = await generateKeyPair('RS256')
const oldJwk = { ...await exportJWK(old.publicKey), kid: 'old' }
const nextJwk = { ...await exportJWK(next.publicKey), kid: 'next' }
const oldToken = await issue(old.privateKey, 'old')
const nextToken = await issue(next.privateKey, 'next')
const unknown = await issue(next.privateKey, 'unknown')

let second = 0
let available = { keys: [oldJwk] }
let cached
let cachedAt = -Infinity
let lastAttempt = -Infinity
let requests = 0
const stopped = new Set()

async function download() {
  requests += 1
  if (!available) throw new Error('模拟下载失败')
  return available
}

async function accepts(token) {
  const { kid } = decodeProtectedHeader(token)
  if (stopped.has(kid)) return false
  const cachedKey = second - cachedAt < 60 && cached?.keys.some(key => key.kid === kid)
  if (!cachedKey && second - lastAttempt >= 5) {
    lastAttempt = second
    try {
      cached = await download()
      cachedAt = second
    } catch (error) {
      if (error.message !== '模拟下载失败') throw error
    }
  }
  if (!cached || second - cachedAt >= 60) return false
  try {
    await verify(token, createLocalJWKSet(cached))
    return true
  } catch (error) {
    if (error instanceof errors.JWKSNoMatchingKey) return false
    throw error
  }
}

async function observe(label, token, expected, downloads) {
  const accepted = await accepts(token)
  assert.equal(accepted, expected)
  assert.equal(requests, downloads)
  console.log(label + '：' + (accepted ? '接受' : '拒绝') + '，累计加载 ' + requests + ' 次')
}

await observe('首次验证旧令牌', oldToken, true, 1)
await observe('重复验证旧令牌', oldToken, true, 1)
available = undefined
second = 5
await observe('遇到新标识，更新失败', nextToken, false, 2)
await observe('间隔内遇到另一未知标识', unknown, false, 2)
await observe('下载失败后，旧缓存仍有效', oldToken, true, 2)
second = 10
available = { keys: [oldJwk, nextJwk] }
await observe('允许更新后找到新公钥', nextToken, true, 3)
second = 15
await observe('更新后仍无匹配密钥', unknown, false, 4)
stopped.add('old')
await observe('缓存仍有效，但旧公钥已停用', oldToken, false, 4)
second = 75
available = undefined
await observe('缓存过期且下载失败', nextToken, false, 5)
