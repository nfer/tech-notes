/** 将已登记术语装饰为提示链接；只修改当前页面的 Markdown token。 */
export function addGlossaryHints(state, { terms, byHref, canonicalHref }) {
  // 名称会进入正则表达式，先转义其中的元字符，避免把名称当成匹配语法。
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(terms.map((t) => escape(t.name)).join('|'), 'g')
  const byName = new Map(terms.map((t) => [t.name, t]))

  // 局部开关和 HTML 范围跨 Markdown 块延续，但每个页面重新初始化。
  let enabled = true
  let htmlDepth = 0
  const trackHtml = (html) => {
    // 只跟踪标签深度以避免在 HTML 内部插入链接，不承担完整 HTML 语法校验。
    for (const match of html.matchAll(/<\/?([A-Za-z][\w:-]*)\b[^>]*>/g)) {
      if (/^<\//.test(match[0])) htmlDepth = Math.max(0, htmlDepth - 1)
      // 自闭合标签和 HTML 空元素没有对应结束标签，不增加深度。
      else if (!/\/\s*>$/.test(match[0]) &&
        !/^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i.test(match[1])) htmlDepth++
    }
  }

  // 显式链接与自动生成的链接使用相同属性，主题组件据此读取提示名称和释义。
  const decorate = (token, term) => {
    token.attrJoin('class', 'glossary-term')
    token.attrSet('data-glossary-name', term.name)
    token.attrSet('data-glossary-summary', term.summary)
  }

  for (let i = 0; i < state.tokens.length; i++) {
    const block = state.tokens[i]
    if (block.type === 'html_block') {
      // 只识别独立成块、内容完全一致的开关注释，避免正文示例误切换提示。
      if (block.content.trim() === '<!-- glossary:off -->') enabled = false
      if (block.content.trim() === '<!-- glossary:on -->') enabled = true
      trackHtml(block.content)
    }
    // inline 块包含正文、标题或单元格内容；标题与表头通过前一个 token 区分。
    if (!enabled || block.type !== 'inline' ||
      ['heading_open', 'th_open'].includes(state.tokens[i - 1]?.type)) continue

    // 重建当前 inline 块的子 token；链接深度只在这一块内有效。
    let linkDepth = 0
    const children = []
    for (const token of block.children ?? []) {
      if (token.type === 'link_open') {
        linkDepth++
        // 索引命中时只添加提示属性，不改 href 或显示文字；地址由 VitePress 随后处理。
        const href = token.attrGet('href') ?? ''
        const term = byHref.get(canonicalHref(href))
        if (term) decorate(token, term)
      }
      if (token.type === 'html_inline') {
        // 原始 HTML 和组件内部不插入自动链接。
        trackHtml(token.content)
      }
      // 只拆分链接和 HTML 范围之外的普通文字；代码等其他 token 原样保留。
      if (token.type !== 'text' || linkDepth || htmlDepth) children.push(token)
      else {
        // offset 是最近一次已添加提示的匹配末尾；被边界判断跳过的匹配仍保留在原文中。
        let offset = 0
        for (const match of token.content.matchAll(pattern)) {
          const term = byName.get(match[0])
          const before = token.content[match.index - 1] ?? ''
          const after = token.content[match.index + match[0].length] ?? ''
          // 中文可以紧邻术语；其他字母、数字和下划线相邻时视为标识的一部分。
          // 例如匹配 ALPHA，但不匹配 ALPHAX 或 name_ALPHA。
          if (/[\p{L}\p{N}_]/u.test(before.replace(/[\u4e00-\u9fff]/g, '')) ||
            /[\p{L}\p{N}_]/u.test(after.replace(/[\u4e00-\u9fff]/g, ''))) continue
          const text = (content) => Object.assign(new state.Token('text', '', 0), { content })
          if (match.index > offset) children.push(text(token.content.slice(offset, match.index)))
          // 将命中内容替换为“链接开始 → 原文 → 链接结束”，不改变显示文字。
          const open = new state.Token('link_open', 'a', 1)
          // VitePress 的链接渲染器统一添加部署 base 并检查目标页面。
          open.attrSet('href', term.href)
          decorate(open, term)
          children.push(open, text(match[0]), new state.Token('link_close', 'a', -1))
          offset = match.index + match[0].length
        }
        // 补回最近一次已添加提示之后的原文；没有添加提示时保留整段原文。
        if (offset < token.content.length) children.push(Object.assign(new state.Token('text', '', 0), { content: token.content.slice(offset) }))
      }
      // 结束 token 已保留，此后遇到的普通文字才允许自动添加链接。
      if (token.type === 'link_close') linkDepth--
    }
    block.children = children
  }
}
