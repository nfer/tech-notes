import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm, stat, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import { createMarkdownRenderer, build } from 'vitepress'
import { setTimeout as delay } from 'node:timers/promises'
import { availablePort } from './test-port.mjs'

const moduleUrl = new URL('./source-pages.mjs', import.meta.url)
const dependencyRoot = dirname(dirname(createRequire(import.meta.url).resolve('vitepress/package.json')))

// 冷启动的首次重建可能超过 5 秒，这里留足余量，超出仍由 --test-timeout 兜底。
const RELOAD_DEADLINE_MS = 15000

async function fixture(t, cleanups = []) {
  const root = await mkdtemp(join(tmpdir(), 'wiki-sources-'))
  // 先关停仍在运行的开发服务器，再删临时目录：反序会在删除时触发重载重启。
  t.after(async () => {
    for (const cleanup of cleanups.reverse()) await cleanup()
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  })
  const options = { docsRoot: join(root, 'docs'), labRoot: join(root, 'lab'), outputRoot: join(root, 'generated') }
  await mkdir(join(options.docsRoot, 'sample/lab'), { recursive: true })
  await mkdir(join(options.labRoot, 'sample/practice'), { recursive: true })
  await writeFile(join(options.docsRoot, 'sample/index.md'), '# Sample\n')
  await writeFile(join(options.docsRoot, 'sample/lab/index.md'), '# Exercises\n')
  await writeFile(join(options.docsRoot, 'sample/note.md'), '# Note\n')
  await writeFile(join(options.labRoot, 'sample/practice/README.md'), '---\ntitle: Practice\nkind: extension\norder: 1\n---\n\n# Practice\n\nOriginal body.\n')
  return options
}

test('README metadata and body generate the same route without a wiki source page', async (t) => {
  const { prepareSiteSources } = await import(moduleUrl)
  const options = await fixture(t)
  const prepared = prepareSiteSources(options)
  assert.equal(prepared.docsRoot, options.outputRoot)
  assert.equal(prepared.sources['sample/lab/practice.md'], join(options.labRoot, 'sample/practice/README.md'))
  assert.match(await readFile(join(options.outputRoot, 'sample/lab/practice.md'), 'utf8'), /title: Practice[\s\S]*Original body/)
  assert.match(await readFile(join(options.outputRoot, 'sample/note.md'), 'utf8'), /# Note/)
  await mkdir(join(options.docsRoot, '.private'))
  await writeFile(join(options.docsRoot, '.private/hidden.md'), '# Hidden')
  prepareSiteSources(options)
  await assert.rejects(stat(join(options.outputRoot, '.private/hidden.md')), { code: 'ENOENT' })
})

test('unchanged pages keep their timestamp and removed ordinary pages are cleaned', async (t) => {
  const { prepareSiteSources } = await import(moduleUrl)
  const options = await fixture(t)
  prepareSiteSources(options)
  const page = join(options.outputRoot, 'sample/lab/practice.md')
  const time = (await stat(page)).mtimeMs
  prepareSiteSources(options)
  assert.equal((await stat(page)).mtimeMs, time)
  await rm(join(options.docsRoot, 'sample/note.md'))
  prepareSiteSources(options)
  await assert.rejects(stat(join(options.outputRoot, 'sample/note.md')), { code: 'ENOENT' })
})

test('duplicate routes and invalid metadata fail before replacing generated content', async (t) => {
  const { prepareSiteSources } = await import(moduleUrl)
  const options = await fixture(t)
  prepareSiteSources(options)
  await writeFile(join(options.docsRoot, 'sample/lab/practice.md'), '# Conflict')
  assert.throws(() => prepareSiteSources(options), /conflict/i)
  await rm(join(options.docsRoot, 'sample/lab/practice.md'))
  await writeFile(join(options.labRoot, 'sample/practice/README.md'), '---\ntitle: Invalid\nkind: extension\n---\n')
  assert.throws(() => prepareSiteSources(options), /metadata/i)
  assert.match(await readFile(join(options.outputRoot, 'sample/lab/practice.md'), 'utf8'), /Original body/)
})

test('published README deletion fails, and restoring it permits generation', async (t) => {
  const { prepareSiteSources } = await import(moduleUrl)
  const options = await fixture(t)
  const source = join(options.labRoot, 'sample/practice/README.md')
  const original = await readFile(source, 'utf8')
  prepareSiteSources(options)
  await rm(source)
  assert.throws(() => prepareSiteSources(options), /README.*missing/i)
  await writeFile(source, original)
  assert.doesNotThrow(() => prepareSiteSources(options))
})

test('fresh directories with scripts require a README, while legacy README files are not published', async (t) => {
  const { prepareSiteSources } = await import(moduleUrl)
  const options = await fixture(t)
  await mkdir(join(options.labRoot, 'sample/legacy'))
  await writeFile(join(options.labRoot, 'sample/legacy/README.md'), '# Legacy\n')
  prepareSiteSources(options)
  await assert.rejects(stat(join(options.outputRoot, 'sample/lab/legacy.md')), { code: 'ENOENT' })
  await rm(join(options.labRoot, 'sample/legacy/README.md'))
  await writeFile(join(options.labRoot, 'sample/legacy/run.mjs'), 'console.log(1)')
  assert.throws(() => prepareSiteSources(options), /README.*missing/i)
})

test('site links remove an existing base once, retain query and hash, and validate missing targets', async (t) => {
  const { siteLinksPlugin } = await import(moduleUrl)
  const options = await fixture(t)
  const md = await createMarkdownRenderer(options.docsRoot, { config: (md) => md.use(siteLinksPlugin, { docsRoot: options.docsRoot, base: '/fixture/' }) }, '/fixture/')
  const html = md.render('[Note](/fixture/sample/note.html?q=1#part) [Other](https://other.invalid/a) `[/unchanged](/absent)`', { relativePath: 'sample/index.md' })
  assert.match(html, /href="\/fixture\/sample\/note.html\?q=1#part"/)
  assert.doesNotMatch(html, /fixture\/fixture/)
  assert.match(html, /https:\/\/other.invalid\/a/)
  assert.throws(() => md.render('[Missing](/sample/absent.html)', { relativePath: 'sample/index.md' }), /page.*missing/i)
})

test('last updated uses the original README rather than the generated page', async (t) => {
  const { prepareSiteSources, sourcePageData } = await import(moduleUrl)
  const options = await fixture(t)
  const prepared = prepareSiteSources(options)
  const hook = sourcePageData(prepared.sources, (source) => {
    assert.equal(source, join(options.labRoot, 'sample/practice/README.md'))
    return 1234567890000
  })
  assert.deepEqual(hook({ relativePath: 'sample/lab/practice.md' }), { lastUpdated: 1234567890000 })
})

async function configured(t, cleanups = []) {
  const options = await fixture(t, cleanups)
  await symlink(dependencyRoot, join(dirname(options.docsRoot), 'node_modules'), 'dir')
  await mkdir(join(options.docsRoot, '.vitepress'))
  const navigation = new URL('../docs/.vitepress/navigation.mjs', import.meta.url).href
  const config = `import { prepareSiteSources, siteLinksPlugin } from ${JSON.stringify(moduleUrl.href)}\nimport { readSidebar } from ${JSON.stringify(navigation)}\nconst prepared = prepareSiteSources(${JSON.stringify(options)})\nexport default { base: '/fixture/', srcDir: prepared.docsRoot, markdown: { config: md => md.use(siteLinksPlugin, { docsRoot: prepared.docsRoot, base: '/fixture/' }) }, themeConfig: { sidebar: readSidebar(prepared.docsRoot), search: { provider: 'local' } } }`
  await writeFile(join(options.docsRoot, '.vitepress/config.mjs'), config)
  return options
}

test('build renders the README route and rejects a missing source', async (t) => {
  const options = await configured(t)
  await build(options.docsRoot)
  const html = await readFile(join(options.docsRoot, '.vitepress/dist/sample/lab/practice.html'), 'utf8')
  assert.match(html, /Original body/)
  assert.match(html, /Practice/)
  await rm(join(options.labRoot, 'sample/practice/README.md'))
  await assert.rejects(build(options.docsRoot), /README.*missing/i)
})

test('preview updates README body and navigation, shows missing-source errors and recovers', async (t) => {
  const { prepareSiteSources } = await import(moduleUrl)
  const { startDevServer } = await import('./dev-server.mjs')
  const cleanups = []
  const options = await configured(t, cleanups)
  const app = await startDevServer(options.docsRoot, { host: '127.0.0.1', port: await availablePort(), strictPort: true }, {
    debounceMs: 40,
    prepareSources: () => prepareSiteSources(options),
    extraWatchRoots: [options.labRoot],
  })
  cleanups.push(() => app.close())
  const source = join(options.labRoot, 'sample/practice/README.md')
  const base = `http://127.0.0.1:${app.server.httpServer.address().port}/fixture/`
  async function until(check) {
    const deadline = Date.now() + RELOAD_DEADLINE_MS
    while (Date.now() < deadline) {
      try { if (await check()) return } catch {}
      await delay(25)
    }
    assert.fail('preview did not reach the expected source state')
  }
  const changed = (await readFile(source, 'utf8')).replace('Original body.', 'Changed body.')
  const initialServer = app.server
  await writeFile(source, changed)
  let initialResponse
  try {
    await until(async () => {
      const response = await fetch(base + 'sample/lab/practice.md')
      initialResponse = { status: response.status, text: await response.text() }
      return initialResponse.text.includes('Changed body.')
    })
  } catch (error) {
    assert.fail(`${error.message}: ${JSON.stringify(initialResponse)}; generated: ${await readFile(join(options.outputRoot, 'sample/lab/practice.md'), 'utf8')}`)
  }
  assert.equal(app.server, initialServer)
  await writeFile(source, changed.replace('title: Practice', 'title: Renamed practice').replace('order: 1', 'order: 3'))
  await until(async () => (await (await fetch(base + '@siteData')).text()).includes('Renamed practice'))
  await rm(source)
  await until(async () => (await fetch(base + 'sample/lab/practice.md')).status === 500)
  assert.match(await (await fetch(base + 'sample/lab/practice.md')).text(), /README.*missing/i)
  await writeFile(source, changed)
  await until(async () => {
    const response = await fetch(base + 'sample/lab/practice.md')
    return response.status === 200 && (await response.text()).includes('Changed body.')
  })
  await writeFile(source, changed + '\n[Missing](/sample/missing.html)\n')
  let lastResponse
  try {
    await until(async () => {
      const response = await fetch(base + 'sample/lab/practice.md')
      lastResponse = { status: response.status, text: await response.text() }
      return response.status === 500
    })
  } catch (error) {
    assert.fail(`${error.message}: ${JSON.stringify(lastResponse)}`)
  }
})
