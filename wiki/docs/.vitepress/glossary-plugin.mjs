import { readGlossary } from '../../scripts/glossary.mjs'

export function glossaryPlugin(md, { docsRoot, base = '/' }) {
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  md.core.ruler.push('glossary', (state) => {
    const terms = readGlossary(docsRoot).sort((a, b) => b.name.length - a.name.length)
    if (!terms.length || state.env.frontmatter?.glossary === false) return
    const path = String(state.env.relativePath ?? state.env.path ?? '').replace(/\\/g, '/')
    if (/(^|\/)glossary\//.test(path)) return
    // 使用 VitePress 的 include 依赖追踪，释义修改时使引用页的渲染缓存失效。
    const includes = state.env.includes ??= []
    for (const source of new Set(terms.map((term) => term.source))) {
      if (!includes.includes(source)) includes.push(source)
    }
    const pattern = new RegExp(terms.map((t) => escape(t.name)).join('|'), 'g')
    const byName = new Map(terms.map((t) => [t.name, t]))
    const byHref = new Map(terms.map((t) => [t.href, t]))
    const seen = new Set()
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
      seen.add(term.name)
    }
    for (let i = 0; i < state.tokens.length; i++) {
      const block = state.tokens[i]
      if (block.type === 'html_block') {
        if (block.content.trim() === '<!-- glossary:off -->') enabled = false
        if (block.content.trim() === '<!-- glossary:on -->') enabled = true
        trackHtml(block.content)
      }
      if (!enabled || block.type !== 'inline' || state.tokens[i - 1]?.type === 'heading_open') continue
      let linkDepth = 0
      const children = []
      for (const token of block.children ?? []) {
        if (token.type === 'link_open') {
          linkDepth++
          const href = token.attrGet('href') ?? ''
          const canonical = href.startsWith(base) ? '/' + href.slice(base.length) : href
          const term = byHref.get(canonical.replace(/\.(?:md|html)(?=#)/, ''))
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
            if (seen.has(term.name) || /[\p{L}\p{N}_]/u.test(before.replace(/[\u4e00-\u9fff]/g, '')) ||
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
