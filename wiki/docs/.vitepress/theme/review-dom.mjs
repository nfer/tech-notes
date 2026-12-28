import { createMark, readMarks, resolveMarks, reviewStorageKey, writeMarks } from './review-marks.mjs'

const slotClass = 'wiki-review-slot'
const ignored = `.${slotClass}, .vp-raw, button, script, style`
const codeContainer = 'div[class*="language-"]'

// 保留链接位置、行内代码和换行等正文结构，忽略主题添加的展示节点。
function content(root, omit) {
  const parts = []
  function visit(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const last = parts.at(-1)
      if (last?.[0] === 'text') last[1] += node.data
      else parts.push(['text', node.data])
      return
    }
    if (!(node instanceof Element) || node.matches(ignored) || (omit && node.matches(omit))) return
    const tag = node.localName
    if (tag === 'img') {
      parts.push([tag, node.getAttribute('src'), node.getAttribute('alt')])
      return
    }
    const semantic = node.matches('a, br, code, p, em, strong, s')
    if (tag === 'a') parts.push([tag, node.getAttribute('href')])
    else if (semantic) parts.push([tag])
    node.childNodes.forEach(visit)
    if (semantic) parts.push(['/', tag])
  }
  root.childNodes.forEach(visit)
  return parts
}

function blockKey(el) {
  let value
  if (el.matches('table')) {
    value = [...el.rows].map((row) => [...row.cells].map((cell) =>
      [cell.localName, cell.rowSpan, cell.colSpan, content(cell)]))
  } else if (el.matches(codeContainer) || el.matches('pre')) {
    const code = el.querySelector('pre code, :scope > code')
    if (!code) return null
    const language = [...el.classList].find((name) => name.startsWith('language-'))
    return JSON.stringify(['code', language || '', code.textContent])
  } else {
    let omit = ''
    if (el.matches('li')) omit = `ul, ol, table, pre, ${codeContainer}`
    if (el.matches(headingSelector)) return JSON.stringify([el.localName, el.id, content(el, '.header-anchor')])
    value = content(el, omit)
    if (!value.some(([tag, text]) => tag === 'img' || (tag === 'text' && text.trim()))) return null
  }
  return JSON.stringify([el.localName, value])
}

const headingSelector = 'h1, h2, h3, h4, h5, h6'

export function reviewButtonFits(right, width, viewportRight, aside) {
  const limit = aside && aside.right > right ? Math.min(viewportRight, aside.left) : viewportRight
  return right + 8 + width <= limit
}

function collect(root) {
  const result = new Map()
  for (const el of root.querySelectorAll(`.vp-doc :is(${headingSelector}, p, li, table, pre, ${codeContainer})`)) {
    if (el.closest('.vp-raw') || el.parentElement.closest('table, pre')) continue
    if (el.matches('p') && el.closest('li')) continue
    if (el.matches('pre') && el.closest(codeContainer)) continue
    const key = blockKey(el)
    if (key) result.set(el, key)
  }
  return result
}

export function reviewButtonText({ reviewed, confirmed, duplicate }) {
  if (duplicate) return '内容重复'
  if (!reviewed) return '审核通过'
  return confirmed ? '已审核' : '取消审核'
}

export function startReview(root, { onState }) {
  const key = reviewStorageKey(location.pathname)
  let storage
  try { storage = window.localStorage } catch { /* 浏览器可能禁用站点存储。 */ }
  let marks = readMarks(storage, key)
  const controls = new Map()
  let notice = ''
  let frame = 0

  function save(next) {
    const ok = writeMarks(storage, key, next)
    notice = ok ? '' : '无法保存审核标记，请检查浏览器站点存储或可用空间。'
    if (ok) marks = next
    return ok
  }

  function toggle(el, expected, button) {
    const blocks = collect(root)
    const keys = [...blocks.values()]
    if (blocks.get(el) === expected && createMark(keys, keys.indexOf(expected))) {
      const current = resolveMarks(keys, readMarks(storage, key)).map(({ mark }) => mark)
      const approved = current.includes(expected)
      if (save(approved ? current.filter((mark) => mark !== expected) : [...current, expected])) {
        button.toggleAttribute('data-confirmed', !approved && matchMedia('(hover: hover)').matches)
      }
    }
    refresh()
  }

  function controlFor(el) {
    let slot = controls.get(el)
    if (!slot) {
      slot = document.createElement('span')
      slot.className = slotClass
      const button = document.createElement('button')
      button.type = 'button'
      slot.append(button)
      controls.set(el, slot)
      button.onpointerleave = button.onblur = () => {
        button.removeAttribute('data-confirmed')
        updateText(button)
      }
    }
    el.classList.add('wiki-review-block')
    // 列表项的入口位于本项文字末尾，子列表各自审核。
    if (el.matches('li')) {
      const nested = [...el.children].find((child) => child.matches('ul, ol')) || null
      if (slot.parentElement !== el || slot.nextSibling !== nested) el.insertBefore(slot, nested)
    } else if (el.nextSibling !== slot) {
      el.after(slot)
    }
    return slot.firstChild
  }

  function updateText(button) {
    const label = reviewButtonText({
      reviewed: button.getAttribute('aria-pressed') === 'true',
      confirmed: button.hasAttribute('data-confirmed'),
      duplicate: button.disabled,
    })
    if (button.textContent !== label) button.textContent = label
  }

  function remove(el, slot) {
    slot.remove()
    el.classList.remove('wiki-review-block')
    el.removeAttribute('data-reviewed')
    controls.delete(el)
  }

  function refresh() {
    observer.disconnect()
    const blocks = collect(root)
    const keys = [...blocks.values()]
    const next = resolveMarks(keys, marks).map(({ mark }) => mark)
    if (next.length !== marks.length) {
      save(next)
      marks = next
    }
    const approved = new Set(marks)
    const seen = new Set()
    const duplicates = new Set()
    for (const value of keys) {
      if (seen.has(value)) duplicates.add(value)
      seen.add(value)
    }
    for (const [el, slot] of controls) {
      if (!blocks.has(el)) remove(el, slot)
    }
    for (const [el, value] of blocks) {
      const button = controlFor(el)
      const reviewed = approved.has(value)
      el.toggleAttribute('data-reviewed', reviewed)
      button.disabled = duplicates.has(value)
      if (!reviewed) button.removeAttribute('data-confirmed')
      button.title = button.disabled ? '本页有相同内容，无法唯一定位' : reviewed ? '取消审核' : '审核通过'
      button.setAttribute('aria-label', button.title)
      button.setAttribute('aria-pressed', String(reviewed))
      updateText(button)
      button.onclick = () => toggle(el, value, button)
    }
    placeButtons()
    onState({ count: marks.length, notice })
    const options = { subtree: true, childList: true, characterData: true, attributes: true,
      attributeFilter: ['href', 'id', 'class', 'src', 'alt', 'rowspan', 'colspan'] }
    observer.observe(root, options)
  }

  function placeButtons() {
    const aside = root.closest('.VPDoc')?.querySelector('.aside')?.getBoundingClientRect()
    const viewportRight = document.documentElement.clientWidth
    // 先读取几何尺寸，再统一写入，避免每个按钮各触发一次重排。
    const placements = Array.from(controls, ([el, slot]) => {
      const right = slot.getBoundingClientRect().right
      const fits = right >= el.getBoundingClientRect().right &&
        reviewButtonFits(right, slot.firstChild.getBoundingClientRect().width, viewportRight, aside)
      return [slot, fits]
    })
    for (const [slot, fits] of placements) slot.toggleAttribute('data-below', !fits)
  }

  function stored(event) {
    if (event.key !== key && event.key !== null) return
    marks = readMarks(storage, key)
    refresh()
  }

  const observer = new MutationObserver(() => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(refresh)
  })
  const resize = new ResizeObserver(placeButtons)
  resize.observe(root)
  window.addEventListener('resize', placeButtons)
  root.classList.add('wiki-review-active')
  window.addEventListener('storage', stored)
  refresh()
  return {
    dispose() {
      observer.disconnect()
      resize.disconnect()
      window.removeEventListener('resize', placeButtons)
      cancelAnimationFrame(frame)
      window.removeEventListener('storage', stored)
      root.classList.remove('wiki-review-active')
      for (const [el, slot] of controls) remove(el, slot)
    },
  }
}
