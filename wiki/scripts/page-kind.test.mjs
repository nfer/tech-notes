import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm, symlink, cp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { createRequire } from 'node:module'
import { setTimeout as delay } from 'node:timers/promises'
import { availablePort } from './test-port.mjs'
import { build } from 'vitepress'
import { readSidebar } from '../docs/.vitepress/navigation.mjs'

const kindUrl = new URL('../docs/.vitepress/page-kind.mjs', import.meta.url)
const navigationUrl = new URL('../docs/.vitepress/navigation.mjs', import.meta.url)
const themeUrl = new URL('../docs/.vitepress/theme/', import.meta.url)
const require = createRequire(import.meta.url)
const dependencyRoot = dirname(dirname(require.resolve('vitepress/package.json')))

// 冷启动的首次重建可能超过 5 秒，这里留足余量，超出仍由 --test-timeout 兜底。
const RELOAD_DEADLINE_MS = 15000

async function fixture(t, cleanups = []) {
  const root = await mkdtemp(join(tmpdir(), 'wiki-kind-'))
  // 先关停仍在运行的开发服务器，再删临时目录：反序会在删除时触发重载重启。
  t.after(async () => {
    for (const cleanup of cleanups.reverse()) await cleanup()
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  })
  // 临时目录只链接已安装的构建依赖，不复制正式文档或样例。
  await symlink(dependencyRoot, join(root, 'node_modules'), 'dir')
  await mkdir(join(root, '.vitepress/theme'), { recursive: true })
  await mkdir(join(root, 'sample'))
  await writeFile(join(root, 'index.md'), '# Fixture home\n')
  await writeFile(join(root, 'guide.md'), '# Fixture guide\n')
  await writeFile(join(root, 'sample/index.md'), '---\ntitle: Sample topic\n---\n\n# Sample topic\n')
  const config = `import { readSidebar } from ${JSON.stringify(navigationUrl.href)}\nimport { pageKindPlugin } from ${JSON.stringify(kindUrl.href)}\nexport default { base: '/fixture/', markdown: { config: (md) => md.use(pageKindPlugin) }, themeConfig: { sidebar: readSidebar(${JSON.stringify(root)}) } }\n`
  await writeFile(join(root, '.vitepress/config.mjs'), config)
  await cp(themeUrl, join(root, '.vitepress/theme'), { recursive: true })
  await cp(kindUrl, join(root, '.vitepress/page-kind.mjs'))
  return { root, config }
}

function page(title, kind, order = 1) {
  return `---\ntitle: ${title}\nkind: ${kind}\norder: ${order}\nglossary: false\n---\n\n# ${title}\n\nIndependent fixture text.\n`
}

test('kind distinguishes purpose from tooltip settings and excludes utility pages', async () => {
  const { getPageKind } = await import(kindUrl)
  assert.equal(getPageKind({ kind: 'note' }, 'sample/a.md'), 'note')
  assert.equal(getPageKind({ kind: 'extension', glossary: false }, 'sample/b.md'), 'extension')
  assert.equal(getPageKind({ kind: 'glossary' }, 'sample/c.md'), 'glossary')
  assert.equal(getPageKind({}, 'sample/a.md'), 'note')
  for (const path of ['index.md', 'sample/index.md', 'guide.md']) assert.equal(getPageKind({}, path), null)
  assert.throws(() => getPageKind({ kind: 'unknown' }, 'sample/a.md'), /Unsupported document kind/)
})

test('sidebar identifies extensions with an accessible icon and leaves definitions unbadged', async (t) => {
  const { root } = await fixture(t)
  await writeFile(join(root, 'sample/a.md'), page('Primary', 'note', 1))
  await writeFile(join(root, 'sample/b.md'), page('Mechanism', 'extension', 2))
  await writeFile(join(root, 'sample/c.md'), page('Definitions', 'glossary', 3))
  const items = readSidebar(root)[0].items
  assert.equal(items[0].text, 'Sample topic')
  assert.equal(items[1].text, 'Primary')
  assert.match(items[2].text, /Mechanism/)
  assert.match(items[2].text, /aria-label="扩展知识"/)
  assert.match(items[2].text, /<svg/)
  assert.equal(items[3].text, 'Definitions')
  assert.deepEqual(items.map((item) => item.link), ['/sample/', '/sample/a', '/sample/b', '/sample/c'])
  assert.match(await readFile(join(root, 'sample/b.md'), 'utf8'), /^title: Mechanism$/m)
})

test('built pages identify notes and extensions while definitions and utilities remain unbadged', async (t) => {
  const { root } = await fixture(t)
  await writeFile(join(root, 'sample/a.md'), page('Primary', 'note', 1))
  await writeFile(join(root, 'sample/b.md'), page('Mechanism', 'extension', 2))
  await writeFile(join(root, 'sample/c.md'), page('Definitions', 'glossary', 3))
  await build(root)
  const dir = join(root, '.vitepress/dist')
  for (const [name, kind, label, title] of [['a', 'note', '主线笔记', 'Primary'], ['b', 'extension', '扩展知识', 'Mechanism'], ['c', 'glossary', '术语定义', 'Definitions']]) {
    const html = await readFile(join(dir, `sample/${name}.html`), 'utf8')
    if (kind === 'glossary') {
      assert.doesNotMatch(html, /data-doc-kind=/)
    } else if (kind === 'extension') {
      assert.match(html, /data-doc-kind="extension"/)
      assert.match(html, /aria-label="扩展知识"[^>]*>[\s\S]*?<svg/)
    } else {
      assert.match(html, new RegExp(`data-doc-kind="${kind}"[^>]*>${label}<`))
    }
    assert.match(html, new RegExp(`<h1[^>]*>${title}\\s*<a`))
    assert.match(html, new RegExp(`<title>${title}`))
  }
  for (const name of ['index.html', 'guide.html', 'sample/index.html']) {
    const html = await readFile(join(dir, name), 'utf8')
    assert.doesNotMatch(html, /data-doc-kind=/)
  }
})

test('invalid kinds fail validation rather than rendering an unmarked article', async (t) => {
  const { root } = await fixture(t)
  await writeFile(join(root, 'sample/a.md'), page('Invalid fixture', 'unknown'))
  await assert.rejects(() => build(root), /Unsupported document kind/)
})

test('changing kind updates live navigation through the existing reload path', async (t) => {
  const { startDevServer } = await import('./dev-server.mjs')
  const cleanups = []
  const { root } = await fixture(t, cleanups)
  await writeFile(join(root, 'sample/a.md'), page('Primary', 'note'))
  const app = await startDevServer(root, { host: '127.0.0.1', port: await availablePort(), strictPort: true }, { debounceMs: 40 })
  cleanups.push(() => app.close())
  const port = app.server.httpServer.address().port
  const url = `http://127.0.0.1:${port}/fixture/@siteData`
  const first = app.server
  await writeFile(join(root, 'sample/a.md'), page('Primary', 'extension'))
  const deadline = Date.now() + RELOAD_DEADLINE_MS
  while (Date.now() < deadline) {
    try {
      const source = await (await fetch(url)).text()
      if (source.includes('扩展知识')) {
        assert.notEqual(app.server, first)
        return
      }
    } catch {}
    await delay(25)
  }
  assert.fail('changing kind did not update the live navigation')
})
