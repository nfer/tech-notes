import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** 术语正文第一段同时用于提示；固定锚点使标题改名不影响链接。 */
export function readGlossary(docsRoot) {
  const dir = join(docsRoot, 'glossary')
  if (!existsSync(dir)) return []
  const terms = []
  const names = new Set()
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'index.md').sort()) {
    const raw = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n')
    const anchors = new Set()
    const lines = raw.split('\n')
    const sections = []
    let fence = null
    for (let i = 0; i < lines.length; i++) {
      const marker = lines[i].match(/^\s{0,3}(`{3,}|~{3,})/)
      if (marker) {
        if (!fence) fence = marker[1]
        else if (marker[1][0] === fence[0] && marker[1].length >= fence.length) fence = null
        continue
      }
      if (!fence && /^## /.test(lines[i])) sections.push({ heading: lines[i].slice(3), start: i })
    }
    for (let i = 0; i < sections.length; i++) {
      const section = sections[i]
      const heading = section.heading.match(/^(.+?) \{#([a-z][a-z0-9-]*)\}$/)
      if (!heading) throw new Error(`${file}: 术语标题需要固定锚点，例如 ## JOSE {#jose}`)
      const [, name, anchor] = heading
      if (names.has(name.toLowerCase())) throw new Error(`${file}: 重复术语 ${name}`)
      if (anchors.has(anchor)) throw new Error(`${file}: 重复锚点 ${anchor}`)
      const body = lines.slice(section.start + 1, sections[i + 1]?.start ?? lines.length).join('\n')
      const summary = body.trim().split(/\n\s*\n/)[0].replace(/\s*\n\s*/g, ' ')
      if (!summary || summary.length > 200 || /[`*<>\[\]{}]|^#/.test(summary)) {
        throw new Error(`${file}: ${name} 的第一段须为不超过 200 字的纯文本释义`)
      }
      names.add(name.toLowerCase())
      anchors.add(anchor)
      terms.push({ name, summary, href: `/glossary/${file.slice(0, -3)}#${anchor}`, source: join(dir, file) })
    }
    if (!sections.length) throw new Error(`${file}: 缺少术语小节`)
  }
  return terms
}
