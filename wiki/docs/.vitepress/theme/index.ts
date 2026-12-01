import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import GlossaryTooltip from './GlossaryTooltip.vue'
import DocKind from './DocKind.vue'
import './style.css'

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, {
    'doc-before': () => h(DocKind),
    'layout-bottom': () => h(GlossaryTooltip),
  }),
}
