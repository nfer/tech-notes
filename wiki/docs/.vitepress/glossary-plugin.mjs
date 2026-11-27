import { readGlossary } from '../../scripts/glossary.mjs'
import { createGlossaryLinkValidator, resolveGlossaryHref } from './glossary/links.mjs'
import { addGlossaryHints } from './glossary/hints.mjs'

/** 注册一个 Markdown 规则，明确保持“校验链接 → 按设置添加提示”的顺序。 */
export function glossaryPlugin(md, { docsRoot, base = '/' }) {
  const { collectAnchors, validateLinks } = createGlossaryLinkValidator(md, { docsRoot })
  md.core.ruler.push('glossary', (state) => {
    // validateLinks 为读取目标页锚点调用 md.render 时，会再次进入这个回调。
    // collectAnchors 检测到内部渲染标记后，保存标题 id 并返回 true。
    // 此处只退出本插件的回调：不再校验目标页链接或添加提示，Markdown 渲染仍会继续。
    if (collectAnchors(state)) return

    // 正常处理页面时重新读取定义，避免修改术语后仍使用旧释义。
    // 长名称先匹配，防止 ALPHA 提前占用 ALPHA PLUS 的文本。
    const terms = readGlossary(docsRoot).sort((a, b) => b.name.length - a.name.length)
    const path = String(state.env.relativePath ?? state.env.path ?? '').replace(/\\/g, '/')
    const byHref = new Map(terms.map((term) => [term.href, term]))
    const canonicalHref = (href) => resolveGlossaryHref(href, { base, path })

    // includes 是 VitePress 的依赖记录；登记目标文件，供渲染缓存失效时使用。
    const includes = state.env.includes ??= []
    const dependOn = (source) => {
      if (!includes.includes(source)) includes.push(source)
    }
    validateLinks(state, { path, byHref, canonicalHref, dependOn })

    // 无术语、整页关闭提示或页面属于术语目录时，跳过提示处理。
    // validateLinks 已在上方执行，因此这些条件不会关闭链接校验。
    if (!terms.length || state.env.frontmatter?.glossary === false || /(^|\/)glossary\//.test(path)) return
    for (const source of new Set(terms.map((term) => term.source))) {
      dependOn(source)
    }
    addGlossaryHints(state, { terms, byHref, canonicalHref })
  })
}
