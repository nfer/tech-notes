<script setup>
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vitepress'
import { reviewEnabled } from './review-marks.mjs'
import { startReview } from './review-dom.mjs'

const router = useRouter()
const enabled = ref(false)
const modeError = ref('')
const state = ref({ count: 0, notice: '' })
const closeUrl = ref('')
let controller
let mounted = false
let generation = 0
let previousAfterRouteChange
let afterRouteChange

async function sync() {
  const current = ++generation
  controller?.dispose()
  controller = undefined
  enabled.value = false
  state.value = { count: 0, notice: '' }
  modeError.value = ''
  await nextTick()
  if (!mounted || current !== generation) return
  let storage
  try { storage = window.localStorage } catch { /* 浏览器可能禁用站点存储。 */ }
  try { enabled.value = reviewEnabled(location.search, storage) } catch {
    modeError.value = '无法保存审查开关，请检查浏览器站点存储或可用空间。'
    return
  }
  if (!enabled.value) return
  const url = new URL(location.href)
  url.searchParams.set('review', '0')
  closeUrl.value = url.href
  const root = document.querySelector('.VPDoc main.main')
  if (root) controller = startReview(root, {
    onState: (value) => { state.value = value },
  })
}

onMounted(() => {
  mounted = true
  previousAfterRouteChange = router.onAfterRouteChange
  const previous = previousAfterRouteChange ?? router.onAfterRouteChanged
  afterRouteChange = async (href) => { await previous?.(href); await sync() }
  router.onAfterRouteChange = afterRouteChange
  void sync()
})
onUnmounted(() => {
  mounted = false
  generation++
  controller?.dispose()
  if (router.onAfterRouteChange === afterRouteChange) router.onAfterRouteChange = previousAfterRouteChange
})
</script>

<template>
  <Teleport to="body">
    <div v-if="enabled || modeError" class="review-status" aria-label="文档审查模式">
      <span role="status" aria-live="polite">{{ modeError || state.notice || `已审核 ${state.count} 块` }}</span>
      <a v-if="enabled" :href="closeUrl">关闭审查</a>
    </div>
  </Teleport>
</template>

<style>
.wiki-review-active .vp-doc .wiki-review-block:has(+ .wiki-review-slot) {
  margin-block-end: 0;
}
.wiki-review-block + .wiki-review-slot { margin-block-end: 16px; }
.vp-code-group .blocks > :not(.active) + .wiki-review-slot { display: none; }
.wiki-review-slot {
  user-select: none;
  display: block;
  position: relative;
  height: 0;
}

/* 覆盖主题自身的不透明表格、代码背景，同时保留文字和语法高亮颜色。 */
.wiki-review-active .vp-doc .wiki-review-block[data-reviewed],
.vp-doc table[data-reviewed] :is(th, td),
.vp-doc .wiki-review-block[data-reviewed] pre {
  background-color: color-mix(in srgb, var(--vp-c-green-1) 14%, var(--vp-c-bg));
}
.vp-doc li.wiki-review-block[data-reviewed] :is(ul, ol),
.vp-doc li[data-reviewed] .wiki-review-block:not([data-reviewed]) {
  background-color: var(--vp-c-bg);
}
.wiki-review-block:hover:not(:has(.wiki-review-block:hover)) + .wiki-review-slot,
li.wiki-review-block:hover:not(:has(.wiki-review-block:hover)) > .wiki-review-slot,
.wiki-review-slot:is(:hover, :has(> button:focus-visible)) {
  --review-visible: 1;
  --review-hit: auto;
}
:is(p, h1, h2, h3, h4, h5, h6).wiki-review-block:not([data-reviewed]):is(:hover, :has(+ .wiki-review-slot:is(:hover, :focus-within))) {
  background: var(--vp-c-brand-soft);
}
:is(table, pre, div).wiki-review-block:is(:hover, :has(+ .wiki-review-slot:is(:hover, :focus-within))) {
  outline: 1px solid var(--vp-c-divider);
}
.wiki-review-slot > button {
  position: absolute;
  z-index: 1;
  inset-inline-start: calc(100% + 8px);
  bottom: 0;
  min-width: 26px;
  min-height: 26px;
  padding-inline: 6px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 5px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 13px;
  line-height: 1.5;
  white-space: nowrap;
  cursor: pointer;
  opacity: var(--review-visible, 0);
  pointer-events: var(--review-hit, none);
}
/* 跨过正文和按钮之间的留白时保持悬停。 */
.wiki-review-slot > button::before {
  content: '';
  position: absolute;
  inset-block: 0;
  inset-inline-end: 100%;
  width: 9px;
}
.wiki-review-slot > button:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
}
.wiki-review-slot > button:disabled {
  cursor: help;
}
.wiki-review-slot[data-below] {
  height: calc(34px * var(--review-visible, 0));
}
.wiki-review-slot[data-below] > button { inset-inline: auto 0; }
@media (hover: none) {
  .wiki-review-slot { --review-visible: 1; --review-hit: auto; }
}
.review-status {
  position: fixed;
  z-index: 110;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg-elv);
  color: var(--vp-c-text-1);
  box-shadow: var(--vp-shadow-2);
  font-size: 13px;
}
.review-status {
  bottom: 16px;
  right: 16px;
  max-width: calc(100vw - 32px);
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 8px 12px;
}
.review-status a { flex-shrink: 0; color: var(--vp-c-brand-1); }
.review-status a:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}
</style>
