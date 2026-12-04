import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { getPageKind, sidebarTitle } from './page-kind.mjs'

/** 从 front-matter 的 title/order 取元数据，没有就退回一级标题、文件名 */
function readMeta(file, relativePath) {
  const raw = readFileSync(file, 'utf8')
  const frontMatter = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  const title = frontMatter?.[1]
    .match(/^title:\s*(.+)$/m)?.[1]
    ?.trim()
    .replace(/^['"]|['"]$/g, '')
  const order = Number(frontMatter?.[1].match(/^order:\s*(\d+)$/m)?.[1] ?? Number.NaN)
  const heading = raw.match(/^#\s+(.+)$/m)?.[1]?.trim()
  const kind = frontMatter?.[1].match(/^kind:\s*(.*)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, '')
  return {
    title: title || heading || file.split('/').pop().replace(/\.md$/, ''),
    order: Number.isFinite(order) ? order : Number.MAX_SAFE_INTEGER,
    kind: getPageKind({ kind }, relativePath),
  }
}

/** 主题目录的标题与顺序都来自该目录的 index.md；没有就退回目录名 */
function topicMeta(docsRoot, dir) {
  const indexFile = resolve(docsRoot, dir, 'index.md')
  if (!existsSync(indexFile)) return { title: dir.split('/').at(-1), order: Number.MAX_SAFE_INTEGER }
  const meta = readMeta(indexFile, `${dir}/index.md`)
  return { title: meta.title, order: meta.order }
}

/** 目录中的页面和子目录按 order 排序；子目录首页作为分组链接。 */
function section(docsRoot, dir, includeIndex = true) {
  const abs = resolve(docsRoot, dir)
  return readdirSync(abs, { withFileTypes: true })
    .flatMap((entry) => {
      const file = entry.name
      if (entry.isDirectory()) {
        if (file.startsWith('.') || file === 'public') return []
        const path = `${dir}/${file}`
        const meta = topicMeta(docsRoot, path)
        const items = section(docsRoot, path, false)
        const hasIndex = existsSync(resolve(docsRoot, path, 'index.md'))
        if (!items.length && !hasIndex) return []
        return [{
          text: meta.title,
          ...(hasIndex ? { link: `/${path}/` } : {}),
          collapsed: true,
          items,
          order: meta.order,
        }]
      }
      if (!file.endsWith('.md') || (file === 'index.md' && !includeIndex)) return []
      const name = file.replace(/\.md$/, '')
      const meta = readMeta(resolve(abs, file), `${dir}/${file}`)
      return [{
        text: sidebarTitle(meta.title, meta.kind),
        link: file === 'index.md' ? `/${dir}/` : `/${dir}/${name}`,
        order: file === 'index.md' ? -1 : meta.order,
      }]
    })
    .sort((a, b) => a.order - b.order || a.text.localeCompare(b.text, 'zh-CN'))
    .map(({ order, ...item }) => item)
}

export function readSidebar(docsRoot) {
  const topics = readdirSync(docsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'public')
    .map((entry) => ({ dir: entry.name, ...topicMeta(docsRoot, entry.name) }))
    .sort((a, b) => a.order - b.order || a.dir.localeCompare(b.dir))

  return topics.map((topic) => ({
    text: topic.title,
    collapsed: false,
    items: section(docsRoot, topic.dir),
  }))
}
