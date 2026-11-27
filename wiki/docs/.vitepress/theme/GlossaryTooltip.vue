<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vitepress'

const route = useRoute()
const visible = ref(false)
const name = ref('')
const summary = ref('')
const popup = ref<HTMLElement>()
const left = ref(0)
const top = ref(0)
let active: HTMLElement | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const id = 'glossary-tooltip'

function cancelHide() { clearTimeout(timer) }
function hide() {
  cancelHide()
  active?.removeAttribute('aria-describedby')
  active = null
  visible.value = false
}
function scheduleHide() {
  cancelHide()
  timer = setTimeout(() => {
    if (active === document.activeElement) return
    hide()
  }, 120)
}
async function show(link: HTMLElement) {
  cancelHide()
  active?.removeAttribute('aria-describedby')
  active = link
  name.value = link.dataset.glossaryName ?? ''
  summary.value = link.dataset.glossarySummary ?? ''
  visible.value = true
  link.setAttribute('aria-describedby', id)
  await nextTick()
  if (active !== link || !popup.value) return
  const rect = link.getBoundingClientRect()
  const box = popup.value.getBoundingClientRect()
  left.value = Math.max(12, Math.min(rect.left, window.innerWidth - box.width - 12))
  top.value = rect.bottom + box.height + 8 <= window.innerHeight - 12
    ? rect.bottom + 8 : Math.max(12, rect.top - box.height - 8)
}
function target(event: Event) {
  return event.target instanceof Element
    ? event.target.closest<HTMLElement>('.vp-doc a.glossary-term') : null
}
function over(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  const link = target(event)
  if (link) void show(link)
}
function out(event: PointerEvent) {
  const link = target(event)
  if (link && !(event.relatedTarget instanceof Node && link.contains(event.relatedTarget))) scheduleHide()
}
function focus(event: FocusEvent) {
  const link = target(event)
  if (link) void show(link)
}
function blur(event: FocusEvent) { if (target(event)) scheduleHide() }
function key(event: KeyboardEvent) { if (event.key === 'Escape') hide() }

watch(() => route.path, hide)
onMounted(() => {
  document.addEventListener('pointerover', over)
  document.addEventListener('pointerout', out)
  document.addEventListener('focusin', focus)
  document.addEventListener('focusout', blur)
  document.addEventListener('keydown', key)
  window.addEventListener('scroll', hide, true)
  window.addEventListener('resize', hide)
})
onUnmounted(() => {
  hide()
  document.removeEventListener('pointerover', over)
  document.removeEventListener('pointerout', out)
  document.removeEventListener('focusin', focus)
  document.removeEventListener('focusout', blur)
  document.removeEventListener('keydown', key)
  window.removeEventListener('scroll', hide, true)
  window.removeEventListener('resize', hide)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" :id="id" ref="popup" role="tooltip" class="glossary-tooltip"
      :style="{ left: `${left}px`, top: `${top}px` }"
      @pointerenter="cancelHide" @pointerleave="scheduleHide">
      <strong>{{ name }}</strong>
      <p>{{ summary }}</p>
    </div>
  </Teleport>
</template>
