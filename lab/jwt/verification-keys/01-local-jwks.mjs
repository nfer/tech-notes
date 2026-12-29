import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createRemoteJWKSet, exportJWK, generateKeyPair, jwtVerify, SignJWT } from 'jose'

function issue(privateKey, kid, expiration) {
  return new SignJWT({ sub: 'member-a', exp: expiration })
    .setProtectedHeader(kid ? { alg: 'RS256', kid } : { alg: 'RS256' }).sign(privateKey)
}

function verify(token, key, time = 1800000000) {
  return jwtVerify(token, key, { algorithms: ['RS256'], currentDate: new Date(time * 1000) })
}

const { privateKey, publicKey } = await generateKeyPair('RS256')
const token = await issue(privateKey, 'notes')
const response = JSON.stringify({ keys: [{ ...await exportJWK(publicKey), kid: 'notes' }] })
const requested = []
const server = createServer((request, reply) => {
  requested.push(request.url)
  reply.writeHead(200, { 'content-type': 'application/json' }).end(response)
})
server.listen(0, '127.0.0.1')
try {
  await once(server, 'listening')
  const keys = createRemoteJWKSet(new URL('http://127.0.0.1:' + server.address().port + '/keys'))
  await verify(token, keys)
  assert.deepEqual(requested, ['/keys'])
  console.log('回环地址的公钥集合：读取 ' + requested.length + ' 次')
  console.log('使用下载的公钥：验证通过')
} finally {
  if (server.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
}
assert.equal(server.listening, false)
console.log('本地服务：已关闭')
