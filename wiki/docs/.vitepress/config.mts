import { defineConfig } from 'vitepress'
import { fileURLToPath } from 'node:url'
import { glossaryPlugin } from './glossary-plugin.mjs'
import { readSidebar } from './navigation.mjs'
import { pageKindPlugin } from './page-kind.mjs'
import { prepareSiteSources, siteLinksPlugin, sourcePageData } from '../../scripts/source-pages.mjs'

const base = '/tech-notes/'
const originalDocsRoot = fileURLToPath(new URL('..', import.meta.url))
const labRoot = fileURLToPath(new URL('../../../lab/', import.meta.url))
const prepared = prepareSiteSources({ docsRoot: originalDocsRoot, labRoot, base })
const docsRoot = prepared.docsRoot

/**
 * 中文分词：MiniSearch 默认按空格切词，中文没有空格，会整段变成一个 token。
 * 用 Intl.Segmenter 按词切，搜「签名」才能命中「JWT 签名机制」。
 */
function tokenizeZh(text: string): string[] {
  const tokens: string[] = []
  // 按中文/非中文切段，英文数字走普通分词
  for (const part of text.split(/([\u4e00-\u9fff]+)/)) {
    if (!part) continue
    if (!/^[\u4e00-\u9fff]/.test(part)) {
      for (const piece of part.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
        if (piece) tokens.push(piece)
      }
      continue
    }
    // 词典分词（如「签名」「机制」）
    if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
      const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' })
      for (const piece of segmenter.segment(part)) {
        if (piece.isWordLike) tokens.push(piece.segment)
      }
    } else {
      tokens.push(...part)
    }
    // 二元组兜底（词典不认识的词，如「鉴权」）
    for (let i = 0; i + 1 < part.length; i += 1) tokens.push(part.slice(i, i + 2))
  }
  return tokens
}

export default defineConfig({
  lang: 'zh-CN',
  base,
  srcDir: docsRoot,
  transformPageData: sourcePageData(prepared.sources),
  vite: {
    plugins: [{
      name: 'wiki-dev-defaults',
      // VitePress 1.6 的静态 server 配置会覆盖启动参数；这里只补默认值。
      config(config, { command }) {
        if (command !== 'serve') return
        return {
          server: {
            host: '127.0.0.1',
            port: 5180,
            strictPort: true,
            ...config.server,
          },
        }
      },
    }],
  },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}favicon.svg` }],
  ],
  title: '研语',
  description: '技术原理、实践与思考',
  lastUpdated: true,
  markdown: {
    config: (md) => md.use(pageKindPlugin).use(siteLinksPlugin, { docsRoot, base }).use(glossaryPlugin, { docsRoot, base }),
  },
  themeConfig: {
    nav: [
      { text: '主题', link: '/topics' },
      { text: '术语', link: '/glossary/' },
    ],
    sidebar: readSidebar(docsRoot),
    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一篇', next: '下一篇' },
    lastUpdated: { text: '最后更新' },
    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索', buttonAriaLabel: '搜索' },
          modal: {
            noResultsText: '没有找到结果',
            resetButtonTitle: '清除查询条件',
            footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' },
          },
        },
        miniSearch: {
          options: {
            tokenize: tokenizeZh,
            processTerm: (term: string) => term.toLowerCase(),
          },
          searchOptions: {
            prefix: true,
            fuzzy: 0.2,
            boost: { title: 4, text: 2 },
          },
        },
      },
    },
  },
})
