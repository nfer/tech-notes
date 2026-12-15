import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import MarkdownIt from 'markdown-it'
import { getPageKind } from '../docs/.vitepress/page-kind.mjs'

const ignored = new Set(['node_modules', 'dist', 'coverage'])
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function files(root, prefix = '') {
  if (!existsSync(root)) return []
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.') || ignored.has(entry.name)) return []
    const path = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) return files(join(root, entry.name), path)
    return entry.isFile() ? [path] : []
  })
}

function metadata(raw, source) {
  const front = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1]
  if (!front) return null
  const field = (name) => front.match(new RegExp(`^${name}:\\s*(.*)$`, 'm'))?.[1]?.trim().replace(/^['"]|['"]$/g, '')
  if (!field('title') || !field('kind') || !/^\d+$/.test(field('order') ?? '')) throw new Error(`Invalid lab metadata: ${source}`)
  getPageKind({ kind: field('kind') }, source)
  return { title: field('title'), kind: field('kind'), order: Number(field('order')) }
}

export function prepareSiteSources({ docsRoot, labRoot, outputRoot = join(docsRoot, '.vitepress/generated'), base = '/' }) {
  docsRoot = resolve(docsRoot)
  labRoot = resolve(labRoot)
  outputRoot = resolve(outputRoot)
  if (docsRoot === outputRoot || labRoot === outputRoot) throw new Error('Generated directory cannot be a source directory')
  const manifest = join(outputRoot, '.sources.json')
  const previous = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : { sources: {}, labs: [] }
  for (const source of previous.labs) if (!existsSync(source)) throw new Error(`Published lab README missing: ${source}`)
  const entries = new Map(files(docsRoot).map((path) => [path, join(docsRoot, path)]))
  const labs = []
  if (existsSync(labRoot)) for (const topic of readdirSync(labRoot, { withFileTypes: true })) {
    if (!topic.isDirectory() || topic.name.startsWith('.') || ignored.has(topic.name)) continue
    for (const exercise of readdirSync(join(labRoot, topic.name), { withFileTypes: true })) {
      if (!exercise.isDirectory() || exercise.name === 'lib' || exercise.name.startsWith('.') || ignored.has(exercise.name)) continue
      const directory = join(labRoot, topic.name, exercise.name)
      const source = join(directory, 'README.md')
      if (!existsSync(source)) {
        if (readdirSync(directory).some((name) => /\.(?:mjs|js|py|sh)$/.test(name))) throw new Error(`Lab README missing: ${source}`)
        continue
      }
      const meta = metadata(readFileSync(source, 'utf8'), source)
      if (!meta) {
        if (previous.labs.includes(source)) throw new Error(`Published lab metadata missing: ${source}`)
        continue
      }
      if (!slug.test(topic.name) || !slug.test(exercise.name)) throw new Error(`Invalid lab path: ${source}`)
      const page = `${topic.name}/lab/${exercise.name}.md`
      if (entries.has(page)) throw new Error(`Page conflict: ${page} (${entries.get(page)} and ${source})`)
      entries.set(page, source)
      labs.push(source)
    }
  }
  // 先读取并验证全部来源，再更新生成目录；正文没有变化时不触发文件监听。
  const contents = new Map([...entries].map(([page, source]) => [page, readFileSync(source)]))
  const md = new MarkdownIt().use(siteLinksPlugin, {
    docsRoot: outputRoot,
    base,
    hasTarget: (target, pathname) => entries.has(target.slice(1)) || entries.has('public' + pathname),
  })
  for (const [page, content] of contents) if (page.endsWith('.md')) md.render(content.toString('utf8'), { relativePath: page })
  const changedFiles = []
  for (const [page, content] of contents) {
    const target = join(outputRoot, page)
    mkdirSync(dirname(target), { recursive: true })
    if (!existsSync(target) || !readFileSync(target).equals(content)) {
      writeFileSync(target, content)
      changedFiles.push(target)
    }
  }
  for (const page of files(outputRoot)) if (!entries.has(page)) rmSync(join(outputRoot, page))
  const sources = Object.fromEntries(entries)
  mkdirSync(outputRoot, { recursive: true })
  writeFileSync(manifest, JSON.stringify({ sources, labs }, null, 2))
  return { docsRoot: outputRoot, sources, changedFiles }
}

export function siteLinksPlugin(md, { docsRoot, base = '/', hasTarget }) {
  md.core.ruler.push('site-links', (state) => {
    const path = String(state.env.relativePath ?? '')
    for (const block of state.tokens) for (const token of block.children ?? []) {
      if (token.type !== 'link_open' && token.type !== 'image') continue
      const attribute = token.type === 'image' ? 'src' : 'href'
      let href = token.attrGet(attribute) ?? ''
      if (!href || href.startsWith('#') || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) continue
      if (base !== '/' && href.startsWith(base)) href = '/' + href.slice(base.length)
      token.attrSet(attribute, href)
      const url = new URL(href, `https://wiki.invalid/${path}`)
      const pathname = decodeURIComponent(url.pathname)
      let target = pathname.endsWith('/') ? pathname + 'index.md' : pathname
      if (!extname(target)) target += '.md'
      else if (target.endsWith('.html')) target = target.slice(0, -5) + '.md'
      const absolute = resolve(docsRoot, '.' + target)
      const publicFile = resolve(docsRoot, 'public', '.' + pathname)
      const exists = hasTarget ? hasTarget(target, pathname) : existsSync(absolute) || existsSync(publicFile)
      if (!exists) throw new Error(`Site page or asset missing: ${path}: ${href}`)
    }
  })
}

export function sourcePageData(sources, timestamp = (source) => {
  try {
    const seconds = execFileSync('git', ['log', '-1', '--format=%ct', '--', source], { cwd: dirname(source), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    return seconds ? Number(seconds) * 1000 : undefined
  } catch { return undefined }
}) {
  return (page) => ({ lastUpdated: sources[page.relativePath] ? timestamp(sources[page.relativePath]) : undefined })
}
