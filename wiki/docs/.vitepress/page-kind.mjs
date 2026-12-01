export const kindLabels = Object.freeze({
  note: '主线笔记',
  extension: '扩展知识',
  glossary: '术语定义',
})

/** 类型描述文档用途；首页和使用说明不属于知识正文。 */
export function getPageKind(frontmatter = {}, relativePath = '') {
  const path = relativePath.replace(/\\/g, '/').replace(/^\//, '')
  const kind = frontmatter.kind
  if (kind !== undefined && !Object.hasOwn(kindLabels, kind)) {
    throw new Error(`${path}: Unsupported document kind: ${String(kind)}`)
  }
  if (!path || /(^|\/)guide\.md$/.test(path) || /(^|\/)index\.md$/.test(path)) return null
  return kind ?? 'note'
}

/** 在构建和开发渲染时检查类型，避免拼写错误被当作普通页面。 */
export function pageKindPlugin(md) {
  md.core.ruler.push('page-kind', (state) => {
    getPageKind(state.env.frontmatter, String(state.env.relativePath ?? state.env.path ?? ''))
  })
}

export const extensionIcon = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 6.5C9 4.5 5.5 4.5 3 5v14c2.5-.5 6-.5 9 1.5V6.5Z"/><path d="M12 6.5c3-2 6.5-2 9-1.5v14c-2.5-.5-6-.5-9 1.5V6.5Z"/></svg>'

export function sidebarTitle(title, kind) {
  if (kind !== 'extension') return title
  // 默认主题把导航标题按 HTML 渲染，附加图标前先转义文档标题。
  const escaped = title.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
  return `${escaped} <span class="sidebar-kind-icon" role="img" aria-label="扩展知识" title="扩展知识">${extensionIcon}</span>`
}
