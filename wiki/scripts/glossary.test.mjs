import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createMarkdownRenderer } from 'vitepress'
import { glossaryPlugin } from '../docs/.vitepress/glossary-plugin.mjs'
import { readGlossary } from './glossary.mjs'

const docsRoot = resolve(import.meta.dirname, '../docs')
const md = await createMarkdownRenderer(docsRoot, {
  config: (md) => md.use(glossaryPlugin, { docsRoot, base: '/tech-notes/' }),
}, '/tech-notes/')
const render = (source, env = {}) => md.render(source, { relativePath: 'jwt/example.md', ...env })
const count = (html) => (html.match(/class="glossary-term"/g) ?? []).length

test('first occurrence links to the deployed page and fixed anchor', () => {
  const html = render('JOSE 和 JOSE；JWS。')
  assert.equal(count(html), 2)
  assert.match(html, /href="\/tech-notes\/glossary\/auth.html#jose"/)
  assert.match(html, /data-glossary-summary="JOSE 是/)
})

test('headings, code, existing links and raw HTML stay intact', () => {
  const html = render('# JOSE\n\n`JOSE` [JOSE](/jwt/header) <span>JOSE</span>\n\n```text\nJOSE\n```\n\n<details>\n\nJOSE\n\n</details>\n\nJOSE')
  assert.equal(count(html), 1)
  assert.match(html, /<span>JOSE<\/span>/)
  assert.match(html, /<details>\s*<p>JOSE<\/p>/)
  assert.doesNotMatch(html, /<a[^>]*><a/)
})

test('English word boundaries and Chinese adjacent text', () => {
  assert.equal(count(render('JWSError MyJOSE JOSE2 JOSE_name name_JOSE')), 0)
  assert.equal(count(render('采用JOSE标准，使用JWS。')), 2)
})

test('explicit glossary links show definitions without nesting links', () => {
  const html = render('[JOSE](/glossary/auth#jose) JOSE')
  assert.equal(count(html), 1)
  assert.doesNotMatch(html, /<a[^>]*><a/)
})

test('page and region opt-outs, and glossary pages', () => {
  assert.equal(count(render('---\nglossary: false\n---\n\nJOSE')), 0)
  assert.equal(count(render('JOSE', { relativePath: 'glossary/auth.md' })), 0)
  const html = render('<!-- glossary:off -->\n\nJOSE\n\n<!-- glossary:on -->\n\nJOSE')
  assert.equal(count(html), 1)
})

test('definition files are registered for live updates', () => {
  const env = { relativePath: 'jwt/example.md', includes: [] }
  md.render('JOSE', env)
  const pages = readdirSync(join(docsRoot, 'glossary'))
    .filter((file) => file.endsWith('.md') && file !== 'index.md')
    .map((file) => join(docsRoot, 'glossary', file))
  assert.deepEqual(env.includes.sort(), pages.sort())
})

test('glossary validation rejects missing definitions, duplicate names and anchors', () => {
  const root = mkdtempSync(join(tmpdir(), 'wiki-glossary-'))
  mkdirSync(join(root, 'glossary'))
  const file = join(root, 'glossary/test.md')
  try {
    writeFileSync(file, '## JOSE\n\n定义。')
    assert.throws(() => readGlossary(root), /固定锚点/)
    writeFileSync(file, '## JOSE {#jose}\n\n')
    assert.throws(() => readGlossary(root), /纯文本释义/)
    writeFileSync(file, '## JOSE {#jose}\n\n定义。\n\n## JOSE {#other}\n\n定义。')
    assert.throws(() => readGlossary(root), /重复术语/)
    writeFileSync(file, '## JOSE {#same}\n\n定义。\n\n## JWS {#same}\n\n定义。')
    assert.throws(() => readGlossary(root), /重复锚点/)
    writeFileSync(file, '## JOSE {#jose}\r\n\r\n定义。\r\n\r\n```md\r\n## 示例标题\r\n```')
    assert.equal(readGlossary(root).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
