export function reviewEnabled(search) {
  const values = new URLSearchParams(search).getAll('review')
  return values.length === 1 && values[0] === '1'
}

export function reviewStorageKey(pathname) {
  return `wiki-review:v1:${pathname}`
}

export function reviewNavigation(href, current, base) {
  const from = new URL(current)
  const url = new URL(href, from)
  if (!reviewEnabled(from.search) || url.origin !== from.origin || !url.pathname.startsWith(base)
    || (!url.pathname.endsWith('/') && !url.pathname.endsWith('.html'))
    || url.searchParams.has('review')) return null
  url.searchParams.set('review', '1')
  return url.href
}

function validMark(mark) {
  return mark && typeof mark.block === 'string' && typeof mark.quote === 'string'
    && Number.isInteger(mark.start) && Number.isInteger(mark.end)
    && mark.start >= 0 && mark.end > mark.start && mark.end <= mark.block.length
    && mark.quote.trim().length > 0 && mark.block.slice(mark.start, mark.end) === mark.quote
}

export function createMark(blocks, blockIndex, start, end) {
  const block = blocks[blockIndex]
  if (typeof block !== 'string') return null
  const mark = { block, start, end, quote: block.slice(start, end) }
  return validMark(mark) && blocks.filter((text) => text === block).length === 1 ? mark : null
}

export function resolveMarks(blocks, marks) {
  const positions = new Map()
  blocks.forEach((text, index) => positions.set(text, positions.has(text) ? -1 : index))
  return marks.filter(validMark).flatMap((mark) => {
    const blockIndex = positions.get(mark.block)
    return blockIndex !== undefined && blockIndex >= 0 ? [{ mark, blockIndex }] : []
  })
}

export function readMarks(storage, key) {
  try {
    const data = JSON.parse(storage.getItem(key))
    return data?.version === 1 && Array.isArray(data.marks) ? data.marks.filter(validMark) : []
  } catch {
    return []
  }
}

export function writeMarks(storage, key, marks) {
  try {
    storage.setItem(key, JSON.stringify({ version: 1, marks }))
    return true
  } catch {
    return false
  }
}
