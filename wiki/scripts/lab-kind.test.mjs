import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm, cp, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { createRequire } from 'node:module'
import { build } from 'vitepress'

const kindUrl = new URL('../docs/.vitepress/page-kind.mjs', import.meta.url)

test('labs have a separate purpose and utility pages remain unbadged', async () => {
  const { getPageKind } = await import(kindUrl)
  assert.equal(getPageKind({ kind: 'lab' }, 'sample/lab/practice.md'), 'lab')
  assert.equal(getPageKind({}, 'sample/lab/index.md'), null)
  assert.equal(getPageKind({ kind: 'extension' }, 'sample/mechanism.md'), 'extension')
})

test('lab sidebar escapes titles and renders exactly one accessible flask', async () => {
  const { sidebarTitle, labIcon } = await import(kindUrl)
  const html = sidebarTitle('<Practice & output>', 'lab')
  assert.match(html, /&lt;Practice &amp; output&gt;/)
  assert.doesNotMatch(html, /扩展知识|<Practice/)
  assert.equal((html.match(/<svg/g) ?? []).length, 1)
  assert.ok(html.includes(labIcon))
  assert.match(labIcon, /M9 3h6M10 3v7/)
  assert.doesNotMatch(html, /data-lab-sidebar|data-lab-style|terminal|test-tube/)
  assert.match(html, /aria-label="配套实验"/)
})

test('README lab type survives source generation without related-note metadata', async (t) => {
  const { prepareSiteSources } = await import('./source-pages.mjs')
  const root = await mkdtemp(join(tmpdir(), 'lab-source-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const options = { docsRoot: join(root, 'docs'), labRoot: join(root, 'lab'), outputRoot: join(root, 'generated') }
  await mkdir(join(options.docsRoot, 'sample'), { recursive: true })
  await mkdir(join(options.labRoot, 'sample/practice'), { recursive: true })
  await writeFile(join(options.docsRoot, 'sample/note.md'), '# Note\n')
  const source = join(options.labRoot, 'sample/practice/README.md')
  const body = '---\ntitle: Practice\nkind: lab\norder: 1\n---\n\n# Practice\n'
  await writeFile(source, body)
  prepareSiteSources(options)
  assert.equal(await readFile(join(options.outputRoot, 'sample/lab/practice.md'), 'utf8'), body)
})

test('built lab pages render the fixed flask without comparison or debugging controls', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'lab-render-'))
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }))
  const dependencyRoot = dirname(dirname(createRequire(import.meta.url).resolve('vitepress/package.json')))
  await symlink(dependencyRoot, join(root, 'node_modules'), 'dir')
  await mkdir(join(root, '.vitepress/theme'), { recursive: true })
  await mkdir(join(root, 'sample/lab'), { recursive: true })
  await cp(new URL('../docs/.vitepress/theme/', import.meta.url), join(root, '.vitepress/theme'), { recursive: true })
  await cp(kindUrl, join(root, '.vitepress/page-kind.mjs'))
  await writeFile(join(root, '.vitepress/config.mjs'), "export default { base: '/fixture/' }\n")
  await writeFile(join(root, 'index.md'), '# Fixture\n')
  await writeFile(join(root, 'sample/note.md'), '# Note\n')
  await writeFile(join(root, 'sample/lab/practice.md'), '---\ntitle: Practice\nkind: lab\n---\n\n# Practice\n')
  await build(root)
  const html = await readFile(join(root, '.vitepress/dist/sample/lab/practice.html'), 'utf8')
  assert.match(html, /data-doc-kind="lab"/)
  assert.equal((html.match(/data-doc-kind="lab"/g) ?? []).length, 1)
  assert.match(html, /aria-label="配套实验"[^>]*>[\s\S]*?<svg/)
  assert.match(html, /M9 3h6M10 3v7/)
  assert.doesNotMatch(html, /标识方案|图标对比|data-lab-preview|lab-style|wiki-lab-style|对应知识页|related-note|五版对比/)
  assert.match(html, /<title>Practice/)
  assert.doesNotMatch(await readFile(join(root, '.vitepress/dist/index.html'), 'utf8'), /图标对比|data-doc-kind="lab"/)
})
