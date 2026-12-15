import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rename, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { availablePort } from './test-port.mjs'

const navigationUrl = new URL('../docs/.vitepress/navigation.mjs', import.meta.url)

// 冷启动的首次重建可能超过 5 秒，这里留足余量，超出仍由 --test-timeout 兜底。
const RELOAD_DEADLINE_MS = 15000

async function fixture(t, cleanups = []) {
  const root = await mkdtemp(join(tmpdir(), 'wiki-navigation-'))
  // 先关停仍在运行的开发服务器，再删临时目录：反序会在删除时触发重载重启。
  t.after(async () => {
    for (const cleanup of cleanups.reverse()) await cleanup()
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
  })
  await mkdir(join(root, '.vitepress'))
  await mkdir(join(root, 'first'))
  await writeFile(join(root, 'index.md'), '# Fixture\n')
  await writeFile(join(root, 'first/index.md'), '---\ntitle: First topic\norder: 1\n---\n\n# First topic\n')
  await writeFile(join(root, 'first/a.md'), '---\ntitle: Alpha\norder: 1\n---\n\n# Alpha\n\nOriginal body.\n')
  await writeFile(join(root, 'first/b.md'), '---\ntitle: Beta\norder: 2\n---\n\n# Beta\n')
  return root
}

async function running(t) {
  const { startDevServer } = await import('./dev-server.mjs')
  const cleanups = []
  const root = await fixture(t, cleanups)
  const config = `import { readSidebar } from ${JSON.stringify(navigationUrl.href)}\nexport default { base: '/fixture/', themeConfig: { sidebar: readSidebar(${JSON.stringify(root)}) } }\n`
  await writeFile(join(root, '.vitepress/config.mjs'), config)
  let reloads = 0
  const app = await startDevServer(root, { host: '127.0.0.1', port: await availablePort(), strictPort: true }, {
    debounceMs: 40,
    onReload: () => { reloads += 1 },
  })
  cleanups.push(() => app.close())
  const address = app.server.httpServer.address()
  const base = `http://127.0.0.1:${address.port}/fixture/`
  async function sidebar() {
    const response = await fetch(base + '@siteData')
    assert.equal(response.status, 200)
    const source = await response.text()
    const encoded = source.match(/JSON\.parse\(("(?:\\.|[^"\\])*")\)/)?.[1]
    assert.ok(encoded, 'development service returns site data')
    return JSON.parse(JSON.parse(encoded)).themeConfig.sidebar
  }
  async function updated(expectation) {
    const deadline = Date.now() + RELOAD_DEADLINE_MS
    let last
    while (Date.now() < deadline) {
      try {
        last = await sidebar()
        if (expectation(last)) return last
      } catch (error) { last = error }
      await delay(25)
    }
    assert.fail(`navigation did not update: ${JSON.stringify(last)}`)
  }
  return { root, app, sidebar, updated, reloads: () => reloads, config }
}

test('navigation keeps metadata ordering, index first and heading fallback', async (t) => {
  const { readSidebar } = await import(navigationUrl)
  const root = await fixture(t)
  await writeFile(join(root, 'first/c.md'), '# Heading fallback\n')
  assert.deepEqual(readSidebar(root), [{
    text: 'First topic', collapsed: false,
    items: [
      { text: 'First topic', link: '/first/' },
      { text: 'Alpha', link: '/first/a' },
      { text: 'Beta', link: '/first/b' },
      { text: 'Heading fallback', link: '/first/c' },
    ],
  }])
})

test('nested directories become ordered groups with a linked index and recursive children', async (t) => {
  const { readSidebar } = await import(navigationUrl)
  const root = await fixture(t)
  await mkdir(join(root, 'first/practice/deeper'), { recursive: true })
  await writeFile(join(root, 'first/practice/index.md'), '---\ntitle: Exercises\norder: 3\n---\n\n# Exercises\n')
  await writeFile(join(root, 'first/practice/start.md'), '---\ntitle: Start\norder: 1\n---\n\n# Start\n')
  await writeFile(join(root, 'first/practice/last.md'), '---\ntitle: Last\norder: 20\n---\n\n# Last\n')
  await writeFile(join(root, 'first/practice/deeper/index.md'), '---\ntitle: More\norder: 2\n---\n\n# More\n')
  await writeFile(join(root, 'first/practice/deeper/page.md'), '# Nested page\n')
  assert.deepEqual(readSidebar(root)[0].items, [
    { text: 'First topic', link: '/first/' },
    { text: 'Alpha', link: '/first/a' },
    { text: 'Beta', link: '/first/b' },
    {
      text: 'Exercises', link: '/first/practice/', collapsed: true,
      items: [
        { text: 'Start', link: '/first/practice/start' },
        {
          text: 'More', link: '/first/practice/deeper/', collapsed: true,
          items: [{ text: 'Nested page', link: '/first/practice/deeper/page' }],
        },
        { text: 'Last', link: '/first/practice/last' },
      ],
    },
  ])
})

test('nested directory names are fallbacks and hidden, public and empty directories are excluded', async (t) => {
  const { readSidebar } = await import(navigationUrl)
  const root = await fixture(t)
  for (const directory of ['appendix', '.private', 'public', 'empty']) await mkdir(join(root, `first/${directory}`))
  for (const directory of ['appendix', '.private', 'public']) await writeFile(join(root, `first/${directory}/page.md`), '# Extra\n')
  assert.deepEqual(readSidebar(root)[0].items.at(-1), {
    text: 'appendix', collapsed: true,
    items: [{ text: 'Extra', link: '/first/appendix/page' }],
  })
  assert.equal(readSidebar(root)[0].items.length, 4)
})

test('nested group creation, metadata edits, page rename and removal update live navigation', async (t) => {
  const { root, updated } = await running(t)
  await mkdir(join(root, 'first/practice'))
  await writeFile(join(root, 'first/practice/index.md'), '---\ntitle: Exercises\norder: 3\n---\n\n# Exercises\n')
  await writeFile(join(root, 'first/practice/start.md'), '# Start\n')
  await updated((groups) => groups[0].items.some((item) => item.link === '/first/practice/' && item.items?.[0]?.link === '/first/practice/start'))
  await writeFile(join(root, 'first/practice/index.md'), '---\ntitle: Renamed exercises\norder: 0\n---\n\n# Exercises\n')
  await updated((groups) => groups[0].items[1]?.text === 'Renamed exercises')
  await rename(join(root, 'first/practice/start.md'), join(root, 'first/practice/renamed.md'))
  await updated((groups) => groups[0].items[1]?.items?.[0]?.link === '/first/practice/renamed')
  await rm(join(root, 'first/practice'), { recursive: true })
  await updated((groups) => groups[0].items.length === 3)
})

test('adding and removing a topic updates the live navigation', async (t) => {
  const { root, updated } = await running(t)
  await mkdir(join(root, 'second'))
  await writeFile(join(root, 'second/index.md'), '---\ntitle: Second topic\norder: 0\n---\n\n# Second topic\n')
  await writeFile(join(root, 'second/page.md'), '# New page\n')
  const added = await updated((groups) => groups[0]?.text === 'Second topic' && groups[0].items.length === 2)
  assert.equal(added[0].items[1].link, '/second/page')
  await rm(join(root, 'second'), { recursive: true })
  await updated((groups) => groups.length === 1 && groups[0].text === 'First topic')
})

test('page creation, rename and removal replace live navigation entries', async (t) => {
  const { root, updated } = await running(t)
  await writeFile(join(root, 'first/c.md'), '# Gamma\n')
  await updated((groups) => groups[0].items.some((item) => item.link === '/first/c'))
  await rename(join(root, 'first/c.md'), join(root, 'first/d.md'))
  await updated((groups) => groups[0].items.some((item) => item.link === '/first/d') && !groups[0].items.some((item) => item.link === '/first/c'))
  await rm(join(root, 'first/d.md'))
  await updated((groups) => groups[0].items.length === 3)
})

test('page and topic metadata changes update labels and ordering', async (t) => {
  const { root, updated } = await running(t)
  await writeFile(join(root, 'first/b.md'), '---\ntitle: Renamed Beta\norder: 0\n---\n\n# Beta\n')
  await updated((groups) => groups[0].items[1].text === 'Renamed Beta')
  await writeFile(join(root, 'first/index.md'), '---\ntitle: Renamed topic\norder: 1\n---\n\n# First topic\n')
  await updated((groups) => groups[0].text === 'Renamed topic' && groups[0].items[0].text === 'Renamed topic')
  await writeFile(join(root, 'first/a.md'), '# New heading\n')
  await updated((groups) => groups[0].items.some((item) => item.text === 'New heading'))
})

test('body edits preserve the server and config while Markdown stays current', async (t) => {
  const { root, app, sidebar, reloads, config } = await running(t)
  const server = app.server
  const before = await sidebar()
  await writeFile(join(root, 'first/a.md'), '---\ntitle: Alpha\norder: 1\n---\n\n# Changed unused heading\n\nChanged body.\n')
  await delay(250)
  assert.equal(app.server, server)
  assert.equal(reloads(), 0)
  assert.deepEqual(await sidebar(), before)
  assert.equal(await readFile(join(root, '.vitepress/config.mjs'), 'utf8'), config)
  const address = server.httpServer.address()
  assert.match(await (await fetch(`http://127.0.0.1:${address.port}/fixture/first/a.md`)).text(), /Changed body/)
})

test('a batch reloads once and closing detaches the watcher', async (t) => {
  const { root, app, updated, reloads } = await running(t)
  for (const name of ['c', 'd', 'e']) await writeFile(join(root, `first/${name}.md`), `# ${name}\n`)
  await updated((groups) => groups[0].items.length === 6)
  await delay(150)
  assert.equal(reloads(), 1)
  await app.close()
  const count = reloads()
  await writeFile(join(root, 'first/f.md'), '# After close\n')
  await delay(150)
  assert.equal(reloads(), count)
  assert.equal(app.server.httpServer.listening, false)
})
