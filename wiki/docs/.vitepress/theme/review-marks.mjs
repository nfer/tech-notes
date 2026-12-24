const modeKey = 'wiki-review:mode:v1'

export function reviewEnabled(search, storage) {
  const values = new URLSearchParams(search).getAll('review')
  if (values.length === 1 && (values[0] === '1' || values[0] === '0')) {
    // 显式参数执行持久开关动作；写入失败由页面提示，不声称已经保存。
    storage.setItem(modeKey, values[0])
    return values[0] === '1'
  }
  try { return storage.getItem(modeKey) === '1' } catch { return false }
}

export function reviewStorageKey(pathname) {
  return `wiki-review:v1:${pathname}`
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
