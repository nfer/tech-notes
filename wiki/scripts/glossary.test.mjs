import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createMarkdownRenderer, disposeMdItInstance } from 'vitepress'
import { glossaryPlugin } from '../docs/.vitepress/glossary-plugin.mjs'
import { readGlossary } from './glossary.mjs'

// 独立样例保护识别规则，正式术语文案、分类和部署配置不参与预期。
const docsRoot = mkdtempSync(join(tmpdir(), 'wiki-glossary-tests-'))
mkdirSync(join(docsRoot, 'glossary'))
after(() => {
  disposeMdItInstance()
  rmSync(docsRoot, { recursive: true, force: true })
})
writeFileSync(join(docsRoot, 'glossary/index.md'), '# Fixture index\n')
writeFileSync(join(docsRoot, 'glossary/first.md'), `# Fixture terms

## ALPHA {#alpha}

Alpha definition.

Further explanation.

## ALPHA PLUS {#alpha-plus}

Longer term definition.
`)
writeFileSync(join(docsRoot, 'glossary/second.md'), `# Fixture terms

## BETA {#beta}

Beta definition.
`)
const base = '/fixture-site/'
const md = await createMarkdownRenderer(docsRoot, {
  config: (md) => md.use(glossaryPlugin, { docsRoot, base }),
}, base)
const render = (source, env = {}) => md.render(source, { relativePath: 'notes/example.md', ...env })

// 检查链接属性与位置；不绑定属性顺序、完整 class 字符串或页面总链接数。
function links(html) {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((match) => {
    assert.doesNotMatch(match[2], /<a\b/i, '链接内部不能再出现链接')
    const attrs = Object.fromEntries([...match[1].matchAll(/([\w:-]+)="([^"]*)"/g)]
      .map((attr) => [attr[1], attr[2]]))
    return { text: match[2], attrs }
  })
}
function termLinks(html) {
  return links(html).filter((link) => link.attrs['data-glossary-name'])
    .map(({ text, attrs }) => ({
      text, href: attrs.href, name: attrs['data-glossary-name'], summary: attrs['data-glossary-summary'],
    }))
}
const alpha = { text: 'ALPHA', href: `${base}glossary/first.html#alpha`, name: 'ALPHA', summary: 'Alpha definition.' }
const beta = { text: 'BETA', href: `${base}glossary/second.html#beta`, name: 'BETA', summary: 'Beta definition.' }
const paragraphs = (html) => [...html.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((match) => match[1])

test('every eligible occurrence gets a link with the definition and deployment base', () => {
  const html = render('ALPHA 和 ALPHA，BETA。\n\nALPHA 和 BETA。')
  const [first, second] = paragraphs(html)
  assert.deepEqual(termLinks(first), [alpha, alpha, beta])
  assert.deepEqual(termLinks(second), [alpha, beta])
  for (const link of links(first)) {
    assert.ok(link.attrs.class.split(/\s+/).includes('glossary-term'))
  }
})

test('longer registered names take precedence', () => {
  assert.deepEqual(termLinks(render('ALPHA PLUS 和 ALPHA PLUS，ALPHA。')), [
    { text: 'ALPHA PLUS', href: `${base}glossary/first.html#alpha-plus`, name: 'ALPHA PLUS', summary: 'Longer term definition.' },
    { text: 'ALPHA PLUS', href: `${base}glossary/first.html#alpha-plus`, name: 'ALPHA PLUS', summary: 'Longer term definition.' },
    alpha,
  ])
})

for (const [label, source, excludedPattern] of [
  ['heading', '# ALPHA\n\nALPHA', /<h1\b[^>]*>([\s\S]*?)<\/h1>/],
  ['inline code', '`ALPHA`\n\nALPHA', /<code\b[^>]*>([\s\S]*?)<\/code>/],
  ['fenced code', '```text\nALPHA\n```\n\nALPHA', /<pre\b[^>]*>([\s\S]*?)<\/pre>/],
  ['inline HTML', '<span>ALPHA</span>\n\nALPHA', /<span>([\s\S]*?)<\/span>/],
  ['block HTML', '<details>\n\nALPHA\n\n</details>\n\nALPHA', /<details>([\s\S]*?)<\/details>/],
]) {
  test(`${label} stays unlinked while ordinary body text gets a hint`, () => {
    const html = render(source)
    const excluded = html.match(excludedPattern)
    assert.ok(excluded, `${label} 应保留原有结构`)
    assert.deepEqual(termLinks(excluded[1]), [])
    assert.deepEqual(termLinks(paragraphs(html).at(-1)), [alpha])
  })
}

test('ordinary links preserve their destination while body text gets a hint', () => {
  const html = render('[ALPHA](/notes/other)\n\nALPHA')
  const [first, second] = paragraphs(html)
  assert.equal(links(first)[0].attrs.href, `${base}notes/other.html`)
  assert.deepEqual(termLinks(first), [])
  assert.deepEqual(termLinks(second), [alpha])
})

test('English identifiers do not match, but adjacent Chinese text does', () => {
  for (const word of ['ALPHAX', 'XALPHA', 'ALPHA2', 'ALPHA_name', 'name_ALPHA']) {
    assert.deepEqual(termLinks(render(word)), [], word)
  }
  assert.deepEqual(termLinks(render('采用ALPHA标准，使用BETA。')), [alpha, beta])
})

for (const extension of ['', '.md', '.html']) {
  test(`explicit glossary links support ${extension || 'extensionless'} destinations`, () => {
    const html = render(`[术语定义](/glossary/first${extension}#alpha)\n\nALPHA`)
    const [first, second] = paragraphs(html)
    assert.deepEqual(termLinks(first), [{ ...alpha, text: '术语定义' }])
    assert.deepEqual(termLinks(second), [alpha])
  })
}

test('page opt-out prevents automatic and explicit glossary hints', () => {
  const html = render('---\nglossary: false\n---\n\nALPHA [定义](/glossary/first#alpha)')
  assert.deepEqual(termLinks(html), [])
  assert.equal(links(html)[0].attrs.href, alpha.href)
})

test('glossary pages do not annotate themselves', () => {
  assert.deepEqual(termLinks(render('ALPHA', { relativePath: 'glossary/first.md' })), [])
})

test('region opt-out skips only the disabled region', () => {
  const html = render('ALPHA\n\n<!-- glossary:off -->\n\nALPHA\n\n<!-- glossary:on -->\n\nALPHA')
  const [before, disabled, enabled] = paragraphs(html)
  assert.deepEqual(termLinks(before), [alpha])
  assert.deepEqual(termLinks(disabled), [])
  assert.deepEqual(termLinks(enabled), [alpha])
})

test('table column headings stay unlinked while every data-cell occurrence gets a hint', () => {
  const html = render('| ALPHA | BETA |\n| --- | --- |\n| ALPHA | BETA |\n| ALPHA | BETA |')
  const header = html.match(/<thead>([\s\S]*?)<\/thead>/)
  assert.ok(header)
  assert.deepEqual(termLinks(header[1]), [])
  const cells = [...html.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)]
  assert.equal(cells.length, 4)
  for (const [i, cell] of cells.entries()) {
    assert.deepEqual(termLinks(cell[1]), [i % 2 === 0 ? alpha : beta])
  }
})

test('dependency registration includes definition pages once and excludes the index', () => {
  const first = join(docsRoot, 'glossary/first.md')
  const second = join(docsRoot, 'glossary/second.md')
  const env = { relativePath: 'notes/example.md', includes: [first] }
  md.render('ALPHA', env)
  assert.deepEqual(env.includes.sort(), [first, second].sort())
  // 此用例只验证依赖登记，不声称浏览器热更新已通过。
})

function validationRoot(t, source, extraSource) {
  const root = mkdtempSync(join(tmpdir(), 'wiki-glossary-validation-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'glossary'))
  writeFileSync(join(root, 'glossary/example.md'), source)
  if (extraSource) writeFileSync(join(root, 'glossary/other.md'), extraSource)
  return root
}

for (const [label, source, reason, extraSource] of [
  ['missing anchor', '## ALPHA\n\nDefinition.', /固定锚点/],
  ['missing definition', '## ALPHA {#alpha}\n\n', /纯文本释义/],
  ['duplicate name within a page', '## ALPHA {#alpha}\n\nDefinition.\n\n## ALPHA {#other}\n\nDefinition.', /重复术语/],
  ['duplicate name across pages', '## ALPHA {#alpha}\n\nDefinition.', /重复术语/, '## ALPHA {#other}\n\nDefinition.'],
  ['duplicate anchor', '## ALPHA {#same}\n\nDefinition.\n\n## BETA {#same}\n\nDefinition.', /重复锚点/],
  ['formatted summary', '## ALPHA {#alpha}\n\n**Definition.**', /纯文本释义/],
  ['overlong summary', `## ALPHA {#alpha}\n\n${'a'.repeat(201)}`, /纯文本释义/],
]) {
  test(`definition validation rejects ${label}`, (t) => {
    const root = validationRoot(t, source, extraSource)
    // 保留拒绝原因的判断，避免不相关异常被当作测试通过。
    assert.throws(() => readGlossary(root), reason)
  })
}

test('CRLF and fenced example headings preserve the definition and anchor', (t) => {
  const root = validationRoot(t, '## ALPHA {#alpha}\r\n\r\nDefinition.\r\n\r\n```md\r\n## Example heading\r\n```')
  const entries = readGlossary(root)
  assert.equal(entries.length, 1)
  assert.equal(entries[0].name, 'ALPHA')
  assert.equal(entries[0].summary, 'Definition.')
  assert.equal(entries[0].href, '/glossary/example#alpha')
})
