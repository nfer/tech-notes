<script setup>
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vitepress'
import { reviewEnabled } from './review-marks.mjs'
import { startReview } from './review-dom.mjs'

const router = useRouter()
const enabled = ref(false)
const modeError = ref('')
const state = ref({ count: 0, candidate: null, notice: '' })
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
  state.value = { count: 0, candidate: null, notice: '' }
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
  const root = document.querySelector('.VPContent')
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
      <span role="status" aria-live="polite">{{ modeError || state.notice || `圈选正文标记审核通过 · ${state.count} 处` }}</span>
      <a v-if="enabled" :href="closeUrl">关闭审查</a>
    </div>
    <div v-if="enabled && state.candidate" class="review-toolbar"
      :style="{ left: `${state.candidate.left}px`, top: `${state.candidate.top}px` }">
      <button type="button" @mousedown.prevent @click="controller?.act()">
        {{ state.candidate.action === 'remove' ? '取消审核' : '审核通过' }}
      </button>
    </div>
  </Teleport>
</template>

<style>
::highlight(wiki-reviewed) {
  background-color: #d9f2df;
  color: #183d26;
}
.dark ::highlight(wiki-reviewed) {
  background-color: #244d34;
  color: #e0f5e6;
}
.review-status, .review-toolbar {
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
.review-toolbar button { padding: 8px 16px; font: inherit; cursor: pointer; }
.review-toolbar button:focus-visible, .review-status a:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}
</style>
