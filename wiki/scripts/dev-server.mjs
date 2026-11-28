import { createServer, disposeMdItInstance } from 'vitepress'
import { watch } from 'node:fs'
import { relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { readSidebar } from '../docs/.vitepress/navigation.mjs'

/** 使用公开的 VitePress 服务接口，目录变化时重新解析配置。 */
export async function startDevServer(docsRoot, serverOptions = {}, { debounceMs = 150, onReload = () => {} } = {}) {
  docsRoot = resolve(docsRoot)
  let server
  let snapshot
  let timer
  let restarting
  let closed = false
  const options = { ...serverOptions }

  function schedule(event, file) {
    const parts = relative(docsRoot, file).split(sep)
    if (parts.some((part) => part.startsWith('.')) || parts[0] === 'public' || parts.length > 2) return
    if (!['add', 'unlink', 'addDir', 'unlinkDir', 'change'].includes(event)) return
    if (event === 'change' && !file.endsWith('.md')) return
    clearTimeout(timer)
    timer = setTimeout(async () => {
      if (closed) return
      try {
        const next = JSON.stringify(readSidebar(docsRoot))
        if (next !== snapshot) await restart()
      } catch (error) {
        server.config.logger.error(`Navigation reload failed: ${error.message}`)
      }
    }, debounceMs)
  }

  async function boot() {
    snapshot = JSON.stringify(readSidebar(docsRoot))
    const next = await createServer(docsRoot, options, restart)
    server = next
    try {
      await next.listen()
      // 重建后保持首次启动选择的端口，端口占用仍按 strictPort 处理。
      const address = next.httpServer.address()
      if (address && typeof address === 'object') options.port = address.port
    } catch (error) {
      await next.close()
      throw error
    }
  }

  async function restart() {
    if (closed) return
    if (!restarting) {
      restarting = (async () => {
        clearTimeout(timer)
        server.config.logger.info('Navigation changed, reloading development server...')
        await server.close()
        disposeMdItInstance()
        if (closed) return
        await boot()
        onReload()
        // 捕捉重建期间发生的目录变化，避免遗漏连续编辑。
        schedule('addDir', docsRoot)
      })().finally(() => { restarting = undefined })
    }
    return restarting
  }

  await boot()
  let watcher
  try {
    watcher = watch(docsRoot, { recursive: true }, (event, file) => {
      schedule(event === 'rename' ? 'add' : 'change', file ? resolve(docsRoot, file) : docsRoot)
    })
  } catch (error) {
    await server.close()
    throw error
  }
  return {
    get server() { return server },
    async close() {
      closed = true
      clearTimeout(timer)
      watcher.close()
      try {
        await restarting
      } finally {
        await server.close()
      }
    },
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      host: { type: 'string' },
      port: { type: 'string' },
      base: { type: 'string' },
      open: { type: 'boolean' },
    },
  })
  const options = { ...values }
  if (values.port !== undefined) {
    options.port = Number(values.port)
    if (!Number.isInteger(options.port) || options.port < 0 || options.port > 65535) throw new Error('port must be an integer between 0 and 65535')
  }
  const app = await startDevServer(fileURLToPath(new URL('../docs/', import.meta.url)), options)
  app.server.printUrls()
  const stop = async () => {
    await app.close()
    process.exit(0)
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
}
