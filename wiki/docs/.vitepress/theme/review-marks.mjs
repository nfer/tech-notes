const modeKey = 'wiki-review:mode:v1'

export function reviewEnabled(search, storage, { base = '/', onCleared } = {}) {
  const values = new URLSearchParams(search).getAll('review')
  if (values.length === 1 && (values[0] === '1' || values[0] === '0')) {
    // 显式参数执行持久开关动作；写入失败由页面提示，不声称已经保存。
    storage.setItem(modeKey, values[0])
    return values[0] === '1'
  }
  if (values.length === 1 && values[0] === 'clear') {
    const prefixes = ['wiki-review:v1:', 'wiki-review:v2:'].map((prefix) => prefix + base)
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
    for (const key of keys) {
      if (prefixes.some((prefix) => key?.startsWith(prefix))) storage.removeItem(key)
    }
    onCleared?.()
  }
  try { return storage.getItem(modeKey) === '1' } catch { return false }
}

export function reviewStorageKey(pathname) {
  return `wiki-review:v2:${pathname}`
}

function validMark(mark) {
  return typeof mark === 'string' && mark.trim().length > 0
}

export function createMark(blocks, index) {
  const mark = blocks[index]
  return validMark(mark) && blocks.indexOf(mark) === blocks.lastIndexOf(mark) ? mark : null
}

export function resolveMarks(blocks, marks) {
  const positions = new Map()
  blocks.forEach((text, index) => positions.set(text, positions.has(text) ? -1 : index))
  return [...new Set(marks.filter(validMark))].flatMap((mark) => {
    const blockIndex = positions.get(mark)
    return blockIndex !== undefined && blockIndex >= 0 ? [{ mark, blockIndex }] : []
  })
}

export function readMarks(storage, key) {
  try {
    const data = JSON.parse(storage.getItem(key))
    return data?.version === 2 && Array.isArray(data.marks) ? data.marks.filter(validMark) : []
  } catch {
    return []
  }
}

export function writeMarks(storage, key, marks) {
  try {
    storage.setItem(key, JSON.stringify({ version: 2, marks }))
    return true
  } catch {
    return false
  }
}
