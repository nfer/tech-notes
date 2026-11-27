import { readGlossary } from '../../scripts/glossary.mjs'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export function glossaryPlugin(md, { docsRoot, base = '/' }) {
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const collectingAnchors = Symbol('glossary-heading-anchors')
  const headingAnchors = (tokens) => new Set(tokens
    .filter((token) => token.type === 'heading_open')
    .map((token) => token.attrGet('id')))
  md.core.ruler.push('glossary', (state) => {
    // 用同一个 Markdown 渲染器读取普通章节锚点，避免另写标题转锚点规则。
    if (state.env[collectingAnchors]) {
      state.env[collectingAnchors].anchors = headingAnchors(state.tokens)
      return
    }
    const terms = readGlossary(docsRoot).sort((a, b) => b.name.length - a.name.length)
    const path = String(state.env.relativePath ?? state.env.path ?? '').replace(/\\/g, '/')
    const byHref = new Map(terms.map((term) => [term.href, term]))
    const includes = state.env.includes ??= []
    const dependOn = (source) => {
      if (!includes.includes(source)) includes.push(source)
    }
    const canonicalHref = (href) => {
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) return null
      const local = href.startsWith(base) ? '/' + href.slice(base.length) : href
      const url = new URL(local, `https://wiki.invalid/${path}`)
      if (!url.pathname.startsWith('/glossary/')) return null
      const pathname = decodeURIComponent(url.pathname).replace(/\.(?:md|html)$/, '')
      return pathname + decodeURIComponent(url.hash)
    }
    const anchorsByFile = new Map()
    // 校验遍历全部 Markdown 链接，不受提示开关、标题或术语页豁免影响。
    for (const block of state.tokens) {
      for (const token of block.children ?? []) {
        if (token.type !== 'link_open') continue
        const href = token.attrGet('href') ?? ''
        const canonical = canonicalHref(href)
        if (!canonical?.includes('#')) continue
        const [target, anchor] = canonical.split('#')
        const source = resolve(docsRoot, '.' + target + (target.endsWith('/') ? 'index.md' : '.md'))
        // 不存在的页面由 VitePress 内置死链检查处理。
        if (!existsSync(source)) continue
        dependOn(source)
        if (byHref.has(canonical)) continue
        if (!anchorsByFile.has(source)) {
          const env = { relativePath: target.slice(1), [collectingAnchors]: {} }
          md.render(readFileSync(source, 'utf8'), env)
          anchorsByFile.set(source, env[collectingAnchors].anchors)
        }
        if (!anchorsByFile.get(source).has(anchor)) {
          throw new Error(`${path || 'Markdown 页面'}：术语页锚点不存在：${href}`)
        }
      }
    }
    if (!terms.length || state.env.frontmatter?.glossary === false || /(^|\/)glossary\//.test(path)) return
    // 使用 VitePress 的 include 依赖追踪，释义修改时使引用页的渲染缓存失效。
    for (const source of new Set(terms.map((term) => term.source))) {
      dependOn(source)
    }
    const pattern = new RegExp(terms.map((t) => escape(t.name)).join('|'), 'g')
    const byName = new Map(terms.map((t) => [t.name, t]))
    let enabled = true
    let htmlDepth = 0
    const trackHtml = (html) => {
      for (const match of html.matchAll(/<\/?([A-Za-z][\w:-]*)\b[^>]*>/g)) {
        if (/^<\//.test(match[0])) htmlDepth = Math.max(0, htmlDepth - 1)
        else if (!/\/\s*>$/.test(match[0]) &&
          !/^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i.test(match[1])) htmlDepth++
      }
    }
    const decorate = (token, term) => {
      token.attrJoin('class', 'glossary-term')
      token.attrSet('data-glossary-name', term.name)
      token.attrSet('data-glossary-summary', term.summary)
    }
    for (let i = 0; i < state.tokens.length; i++) {
      const block = state.tokens[i]
      if (block.type === 'html_block') {
        if (block.content.trim() === '<!-- glossary:off -->') enabled = false
        if (block.content.trim() === '<!-- glossary:on -->') enabled = true
        trackHtml(block.content)
      }
      if (!enabled || block.type !== 'inline' ||
        ['heading_open', 'th_open'].includes(state.tokens[i - 1]?.type)) continue
      let linkDepth = 0
      const children = []
      for (const token of block.children ?? []) {
        if (token.type === 'link_open') {
          linkDepth++
          const href = token.attrGet('href') ?? ''
          const term = byHref.get(canonicalHref(href))
          if (term) decorate(token, term)
        }
        if (token.type === 'html_inline') {
          // 原始 HTML 和组件内部不插入自动链接。
          trackHtml(token.content)
        }
        if (token.type !== 'text' || linkDepth || htmlDepth) children.push(token)
        else {
          let offset = 0
          for (const match of token.content.matchAll(pattern)) {
            const term = byName.get(match[0])
            const before = token.content[match.index - 1] ?? ''
            const after = token.content[match.index + match[0].length] ?? ''
            if (/[\p{L}\p{N}_]/u.test(before.replace(/[\u4e00-\u9fff]/g, '')) ||
              /[\p{L}\p{N}_]/u.test(after.replace(/[\u4e00-\u9fff]/g, ''))) continue
            const text = (content) => Object.assign(new state.Token('text', '', 0), { content })
            if (match.index > offset) children.push(text(token.content.slice(offset, match.index)))
            const open = new state.Token('link_open', 'a', 1)
            // VitePress 的链接渲染器统一添加部署 base 并检查目标页面。
            open.attrSet('href', term.href)
            decorate(open, term)
            children.push(open, text(match[0]), new state.Token('link_close', 'a', -1))
            offset = match.index + match[0].length
          }
          if (offset < token.content.length) children.push(Object.assign(new state.Token('text', '', 0), { content: token.content.slice(offset) }))
        }
        if (token.type === 'link_close') linkDepth--
      }
      block.children = children
    }
  })
}
