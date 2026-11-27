import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** 将术语链接统一为 /glossary/页面#锚点；非本地术语链接返回 null。 */
export function resolveGlossaryHref(href, { base, path }) {
  // 带协议的地址和 //host 地址不按本仓库的 Markdown 页面路径解释。
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) return null
  // 去掉部署前缀，例如 /tech-notes/glossary/auth → /glossary/auth。
  const local = href.startsWith(base) ? '/' + href.slice(base.length) : href
  // URL 只用于解析相对路径、查询参数和锚点，不发起网络请求。
  const url = new URL(local, `https://wiki.invalid/${path}`)
  if (!url.pathname.startsWith('/glossary/')) return null
  // 无扩展名、.md 和 .html 链接共用同一术语索引。
  const pathname = decodeURIComponent(url.pathname).replace(/\.(?:md|html)$/, '')
  return pathname + decodeURIComponent(url.hash)
}

/** 每个插件实例拥有自己的内部渲染标记，不保存跨页面的锚点缓存。 */
export function createGlossaryLinkValidator(md, { docsRoot }) {
  const collectingAnchors = Symbol('glossary-heading-anchors')

  // 普通页面没有 Symbol 标记，返回 false，由入口继续校验和提示处理。
  // 有标记时，把标题 token 的 id 写回调用者传入的 env，再返回 true 让入口退出回调。
  const collectAnchors = (state) => {
    if (!state.env[collectingAnchors]) return false
    state.env[collectingAnchors].anchors = new Set(state.tokens
      .filter((token) => token.type === 'heading_open')
      .map((token) => token.attrGet('id')))
    return true
  }

  const validateLinks = (state, { path, byHref, canonicalHref, dependOn }) => {
    // 同一次校验中，多个链接可以共用目标页解析结果；下次渲染重新读取。
    const anchorsByFile = new Map()
    for (const block of state.tokens) {
      for (const token of block.children ?? []) {
        // 普通链接与引用式链接都会解析成 link_open；代码和原始 HTML 不会。
        if (token.type !== 'link_open') continue
        const href = token.attrGet('href') ?? ''
        const canonical = canonicalHref(href)
        if (!canonical?.includes('#')) continue
        const [target, anchor] = canonical.split('#')
        // 站点绝对路径相对于 docsRoot；目录链接对应 index.md。
        const source = resolve(docsRoot, '.' + target + (target.endsWith('/') ? 'index.md' : '.md'))
        // 不存在的页面交给 VitePress 内置死链检查，不在这里重复报错。
        if (!existsSync(source)) continue
        dependOn(source)
        // readGlossary 已验证固定术语锚点，索引命中后不必再次渲染目标页。
        if (byHref.has(canonical)) continue
        if (!anchorsByFile.has(source)) {
          // 未命中术语索引，也可能指向页面标题或其他普通章节。
          // md.render 会再次进入插件；Symbol 标记让 collectAnchors 只保存标题 id。
          // 内层插件回调提前退出，不再跟随目标页的链接，防止页面互相引用时无限递归。
          // 同一个渲染器负责生成标题 id，避免在校验器中另写一套锚点生成规则。
          const env = { relativePath: target.slice(1), [collectingAnchors]: {} }
          md.render(readFileSync(source, 'utf8'), env)
          anchorsByFile.set(source, env[collectingAnchors].anchors)
        }
        if (!anchorsByFile.get(source).has(anchor)) {
          // 原始链接比归一化后的地址更便于写作者定位和修改。
          throw new Error(`${path || 'Markdown 页面'}：术语页锚点不存在：${href}`)
        }
      }
    }
  }

  return { collectAnchors, validateLinks }
}
