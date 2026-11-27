import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vitepress'

const docsRoot = fileURLToPath(new URL('../docs/', import.meta.url))

// 只解析真实启动配置，不监听端口，也不依赖手动启动的服务或站点路径。
async function withServer(options, verify) {
  const server = await createServer(docsRoot, {
    middlewareMode: true,
    hmr: false,
    watch: null,
    ...options,
  })
  try {
    verify(server.config.server)
  } finally {
    await server.close()
  }
}

test('development defaults keep the bookmark host and port and reject port fallback', async () => {
  await withServer({}, (server) => {
    assert.deepEqual({
      host: server.host,
      port: server.port,
      strictPort: server.strictPort,
    }, {
      host: '127.0.0.1',
      port: 5180,
      strictPort: true,
    })
  })
})

test('explicit startup options can override the development defaults', async () => {
  await withServer({ host: 'localhost', port: 5182, strictPort: false }, (server) => {
    assert.deepEqual({
      host: server.host,
      port: server.port,
      strictPort: server.strictPort,
    }, {
      host: 'localhost',
      port: 5182,
      strictPort: false,
    })
  })
})
