import { createMark, readMarks, resolveMarks, reviewStorageKey, writeMarks } from './review-marks.mjs'

const highlightName = 'wiki-reviewed'

function paragraphs(root) {
  return [...root.querySelectorAll('.vp-doc p')].filter((p) =>
    !p.closest('table, pre, .vp-raw') && !p.querySelector('img, br, button, input, script, style'))
}

// 链接目标属于被审核内容；文字相同但链接改向时也撤销标记。
function blockText(block) {
  const links = [...block.querySelectorAll('a')].map((a) => a.getAttribute('href'))
  return `${block.textContent}\u0000${JSON.stringify(links)}`
}

function rangeFor(block, start, end) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let offset = 0
  let hasStart = false
  while (walker.nextNode()) {
    const node = walker.currentNode
    const next = offset + node.textContent.length
    if (!hasStart && start < next) {
      range.setStart(node, start - offset)
      hasStart = true
    }
    if (hasStart && end <= next) {
      range.setEnd(node, end - offset)
      return range
    }
    offset = next
  }
  return null
}

function paragraphOf(node) {
  return (node instanceof Element ? node : node.parentElement)?.closest('p')
}

export function startReview(root, { onState }) {
  const key = reviewStorageKey(location.pathname)
  let storage
  try { storage = window.localStorage } catch { /* 浏览器可能禁用站点存储。 */ }
  let marks = readMarks(storage, key)
  let ranges = []
  let candidate = null
  let notice = ''
  let disposed = false
  let frame = 0
  const supported = typeof Highlight !== 'undefined' && Boolean(globalThis.CSS?.highlights)

  function emit() {
    onState({ count: marks.length, candidate: candidate && {
      action: candidate.remove.length ? 'remove' : 'approve',
      left: Math.max(12, Math.min(candidate.rect.left, window.innerWidth - 156)),
      top: Math.max(12, Math.min(candidate.rect.bottom + 8, window.innerHeight - 100)),
    }, notice: !supported ? '当前浏览器不支持文本审核高亮，请使用新版 Chrome。' : notice })
  }

  function save(next) {
    if (!writeMarks(storage, key, next)) {
      notice = '无法保存审核标记，请检查浏览器站点存储或可用空间。'
      emit()
      return false
    }
    marks = next
    notice = ''
    return true
  }

  function refresh() {
    if (disposed || !supported) return
    const blocks = paragraphs(root)
    const resolved = resolveMarks(blocks.map(blockText), marks)
    const next = resolved.map(({ mark }) => mark)
    if (next.length !== marks.length) {
      // 无效记录立即失效；写入失败也不继续显示旧高亮。
      save(next)
      marks = next
    }
    ranges = resolved.flatMap(({ mark, blockIndex }) => {
      const range = rangeFor(blocks[blockIndex], mark.start, mark.end)
      return range ? [{ mark, range }] : []
    })
    CSS.highlights.set(highlightName, new Highlight(...ranges.map(({ range }) => range)))
    candidate = null
    emit()
  }

  function selection() {
    if (disposed || !supported) return
    candidate = null
    const selected = window.getSelection()
    if (!selected?.rangeCount || selected.isCollapsed) return emit()
    const range = selected.getRangeAt(0)
    const block = paragraphOf(range.startContainer)
    const blocks = paragraphs(root)
    if (!block || block !== paragraphOf(range.endContainer) || !blocks.includes(block)) return emit()
    const before = document.createRange()
    before.selectNodeContents(block)
    before.setEnd(range.startContainer, range.startOffset)
    const start = before.toString().length
    const end = start + range.toString().length
    const mark = createMark(blocks.map(blockText), blocks.indexOf(block), start, end)
    if (!mark) return emit()
    const remove = marks.filter((old) => old.block === mark.block && old.start < end && old.end > start)
    candidate = { mark, range: range.cloneRange(), remove, rect: range.getBoundingClientRect() }
    emit()
  }

  function pointer(event) {
    if (event.target instanceof Element && event.target.closest('.review-toolbar')) return
    if (window.getSelection()?.toString()) return selection()
    candidate = null
    const hit = ranges.find(({ range }) => [...range.getClientRects()].some((rect) =>
      event.clientX >= rect.left && event.clientX <= rect.right
      && event.clientY >= rect.top && event.clientY <= rect.bottom))
    if (hit) candidate = { mark: hit.mark, remove: [hit.mark], rect: hit.range.getBoundingClientRect() }
    emit()
  }

  function act() {
    if (!candidate) return
    const current = candidate
    // 点击之前再次确认正文，避免热更新后把旧选择写回。
    const blocks = paragraphs(root)
    if (!resolveMarks(blocks.map(blockText), [current.mark]).length) return refresh()
    const next = current.remove.length ? marks.filter((mark) => !current.remove.includes(mark))
      : [...marks, current.mark]
    if (save(next)) {
      window.getSelection()?.removeAllRanges()
      refresh()
    }
  }

  function clearCandidate(event) {
    if (event.type === 'keydown' && event.key !== 'Escape') return
    candidate = null
    emit()
  }

  function changed() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(refresh)
  }

  function stored(event) {
    if (event.key !== key && event.key !== null) return
    marks = readMarks(storage, key)
    refresh()
  }

  const observer = new MutationObserver(changed)
  if (supported) observer.observe(root, { childList: true, characterData: true, attributes: true,
    attributeFilter: ['href'], subtree: true })
  document.addEventListener('selectionchange', selection)
  document.addEventListener('pointerup', pointer)
  document.addEventListener('keydown', clearCandidate)
  window.addEventListener('scroll', clearCandidate, true)
  window.addEventListener('resize', clearCandidate)
  window.addEventListener('storage', stored)
  refresh()
  emit()

  return {
    act,
    dispose() {
      disposed = true
      observer.disconnect()
      cancelAnimationFrame(frame)
      globalThis.CSS?.highlights?.delete(highlightName)
      document.removeEventListener('selectionchange', selection)
      document.removeEventListener('pointerup', pointer)
      document.removeEventListener('keydown', clearCandidate)
      window.removeEventListener('scroll', clearCandidate, true)
      window.removeEventListener('resize', clearCandidate)
      window.removeEventListener('storage', stored)
    },
  }
}
