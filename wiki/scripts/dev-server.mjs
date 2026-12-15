import { createServer, disposeMdItInstance } from 'vitepress'
import { realpathSync, watch } from 'node:fs'
import { relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { readSidebar } from '../docs/.vitepress/navigation.mjs'
import { prepareSiteSources } from './source-pages.mjs'

/** 使用公开的 VitePress 服务接口，目录变化时重新解析配置。 */
export async function startDevServer(docsRoot, serverOptions = {}, { debounceMs = 150, onReload = () => {}, prepareSources, extraWatchRoots = [] } = {}) {
  docsRoot = resolve(docsRoot)
  let server
  let snapshot
  let timer
  let restarting
  let closing
  let closed = false
  let sourceRoot = docsRoot
  let sourceError
  const options = { ...serverOptions }

  function schedule(event, file, sourceDirectory = docsRoot) {
    const parts = relative(sourceDirectory, file).split(sep)
    if (parts.some((part) => part.startsWith('.')) || (!prepareSources && parts.includes('public'))) return
    if (!['add', 'unlink', 'addDir', 'unlinkDir', 'change'].includes(event)) return
    if (event === 'change' && !file.endsWith('.md') && !prepareSources) return
    clearTimeout(timer)
    timer = setTimeout(async () => {
      if (closed) return
      try {
        const hadError = Boolean(sourceError)
        const prepared = prepareSources?.()
        if (prepared) sourceRoot = prepared.docsRoot
        sourceError = undefined
        const next = JSON.stringify(readSidebar(sourceRoot))
        if (next !== snapshot) await restart()
        else if (hadError || prepared?.changedFiles.length) {
          // 生成目录可能在 Vite 根目录外，显式通知变化，清理文件和模块缓存。
          server.moduleGraph.invalidateAll()
          for (const file of prepared?.changedFiles ?? []) server.watcher.emit('change', realpathSync(file))
          server.ws.send({ type: 'full-reload' })
        }
      } catch (error) {
        server.config.logger.error(`Navigation reload failed: ${error.message}`)
        if (prepareSources) {
          sourceError = error
          server.ws.send({ type: 'error', err: { message: error.message, stack: error.stack, plugin: 'wiki-sources' } })
        }
      }
    }, debounceMs)
  }

  async function boot() {
    if (closed) return
    if (prepareSources) sourceRoot = prepareSources().docsRoot
    snapshot = JSON.stringify(readSidebar(sourceRoot))
    const next = await createServer(docsRoot, options, restart)
    server = next
    if (prepareSources) next.watcher.add(sourceRoot)
    // 来源验证失败后阻止静态文件和模块继续返回旧生成内容。
    if (prepareSources) next.middlewares.stack.unshift({ route: '', handle(request, response, nextMiddleware) {
      if (!sourceError) return nextMiddleware()
      response.statusCode = 500
      response.setHeader('Content-Type', 'text/plain; charset=utf-8')
      response.end(sourceError.message)
    } })
    try {
      await next.listen()
      // 关闭期间完成的重建立即回收，避免留下仍在监听的句柄。
      if (closed) {
        await next.close()
        return
      }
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
  const watchers = []
  try {
    for (const root of [docsRoot, ...extraWatchRoots]) {
      watchers.push(watch(root, { recursive: true }, (event, file) => {
        const path = file ? resolve(root, file) : root
        // 额外来源不在 docsRoot 下，按其自身路径排除隐藏目录和依赖。
        const parts = relative(root, path).split(sep)
        if (parts.some((part) => part.startsWith('.') || ['node_modules', 'dist', 'coverage'].includes(part))) return
        schedule(event === 'rename' ? 'add' : 'change', path, root)
      }))
    }
  } catch (error) {
    for (const watcher of watchers) watcher.close()
    await server.close()
    throw error
  }
  return {
    get server() { return server },
    async close() {
      if (!closing) closing = (async () => {
        closed = true
        clearTimeout(timer)
        for (const watcher of watchers) watcher.close()
        // 有界等待：一次卡住的重建不能把关闭和调用方一起拖死。
        if (restarting) await bounded(restarting.catch(() => {}), 'pending restart')
        await bounded(server.close(), 'server close')
      })()
      return closing
    },
  }
}

const CLOSE_TIMEOUT_MS = 5000

/** 等待 promise 结束，但不超过关闭上限，超时只记录不抛出。 */
function bounded(promise, label) {
  let timer
  const limit = new Promise((resolve) => {
    timer = setTimeout(() => {
      console.warn(`[wiki] close timed out while waiting for ${label}`)
      resolve()
    }, CLOSE_TIMEOUT_MS)
    timer.unref?.()
  })
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer))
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
  const docsRoot = fileURLToPath(new URL('../docs/', import.meta.url))
  const labRoot = fileURLToPath(new URL('../../lab/', import.meta.url))
  const app = await startDevServer(docsRoot, options, {
    prepareSources: () => prepareSiteSources({ docsRoot, labRoot, base: values.base ?? '/tech-notes/' }),
    extraWatchRoots: [labRoot],
  })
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
