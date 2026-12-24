import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  reviewEnabled, reviewStorageKey, createMark, resolveMarks, readMarks, writeMarks,
} from '../docs/.vitepress/theme/review-marks.mjs'

function localStore() {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }
}

test('URL 参数执行开关动作，无参数页面与刷新沿用浏览器状态', () => {
  const storage = localStore()
  assert.equal(reviewEnabled('', storage), false, '未设置时默认关闭')
  assert.equal(reviewEnabled('?other=1&review=1', storage), true)
  assert.equal(reviewEnabled('', storage), true, '移除参数后仍开启')
  assert.equal(reviewEnabled('?other=2', { ...storage }), true, '新页面重新读取同一份存储')
  assert.equal(reviewEnabled('?review=0', storage), false)
  assert.equal(reviewEnabled('', { ...storage }), false, '关闭后刷新仍关闭')
  assert.equal(reviewEnabled('?review=1', storage), true, '可再次开启')
  assert.notEqual(reviewStorageKey('/fixture/a.html'), reviewStorageKey('/fixture/b.html'))
})

test('无效或重复参数不改变已保存的开关', () => {
  const storage = localStore()
  for (const query of ['', '?review=0', '?review=false', '?review', '?review=2']) {
    assert.equal(reviewEnabled(query, storage), false)
  }
  reviewEnabled('?review=1', storage)
  for (const query of ['?review=false', '?review', '?review=2', '?review=1&review=0']) {
    assert.equal(reviewEnabled(query, storage), true)
    assert.equal(reviewEnabled('', storage), true)
  }
})

test('记录精确圈选范围，拒绝空白、越界和歧义段落', () => {
  const blocks = ['Before.', 'A reviewed phrase after.']
  const mark = createMark(blocks, 1, 2, 17)
  assert.equal(mark.quote, 'reviewed phrase')
  assert.equal(mark.block, blocks[1])
  assert.equal(createMark(['same', 'same'], 0, 0, 4), null)
  for (const [start, end] of [[-1, 4], [0, 100], [4, 4], [5, 2], [0.5, 4]]) {
    assert.equal(createMark(blocks, 1, start, end), null)
  }
  assert.equal(createMark(['  text'], 0, 0, 2), null)
})

test('开关动作保留审核记录，存储失败不能声称持久开启', () => {
  const storage = localStore()
  const key = reviewStorageKey('/fixture/a.html')
  const mark = createMark(['Reviewed sentence.'], 0, 0, 8)
  writeMarks(storage, key, [mark])
  reviewEnabled('?review=1', storage)
  reviewEnabled('?review=0', storage)
  assert.deepEqual(readMarks(storage, key), [mark])
  const blocked = {
    getItem() { throw new Error('blocked') },
    setItem() { throw new Error('quota') },
  }
  assert.equal(reviewEnabled('', blocked), false)
  assert.throws(() => reviewEnabled('?review=1', blocked), /quota/)
  assert.throws(() => reviewEnabled('?review=0', blocked), /quota/)
})

test('刷新、无关段落插入和调序保留原圈选', () => {
  const blocks = ['First paragraph.', 'Reviewed sentence.', 'Last paragraph.']
  const mark = createMark(blocks, 1, 0, 8)
  assert.deepEqual(resolveMarks(blocks, [mark]), [{ mark, blockIndex: 1 }])
  assert.deepEqual(resolveMarks(['New paragraph.', blocks[2], blocks[1]], [mark]),
    [{ mark, blockIndex: 2 }])
})

test('修改、删除或重复段落撤销标记，不迁移到相似文字', () => {
  const mark = createMark(['Reviewed sentence.'], 0, 0, 8)
  for (const blocks of [[], ['Changed sentence.'], ['Reviewed sentence!'],
    ['Reviewed sentence.', 'Reviewed sentence.']]) {
    assert.deepEqual(resolveMarks(blocks, [mark]), [])
  }
})

test('逐条恢复，损坏的记录不影响其他有效标记', () => {
  const blocks = ['First paragraph.', 'Second paragraph.']
  const first = createMark(blocks, 0, 0, 5)
  const second = createMark(blocks, 1, 0, 6)
  assert.deepEqual(resolveMarks(blocks, [first, null, {}, { ...second, quote: 'wrong' }, second]),
    [{ mark: first, blockIndex: 0 }, { mark: second, blockIndex: 1 }])
})

test('本地存储隔离页面并拒绝未知格式，写入失败明确返回', () => {
  const values = new Map()
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }
  const key = reviewStorageKey('/fixture/a.html')
  const mark = createMark(['Reviewed sentence.'], 0, 0, 8)
  assert.equal(writeMarks(storage, key, [mark]), true)
  assert.deepEqual(readMarks(storage, key), [mark])
  assert.deepEqual(readMarks(storage, reviewStorageKey('/fixture/b.html')), [])
  for (const value of ['{', 'null', '[]', '{"version":2,"marks":[]}',
    '{"version":1,"marks":[{}]}']) {
    values.set(key, value)
    assert.deepEqual(readMarks(storage, key), [])
  }
  const unavailable = {
    getItem() { throw new Error('blocked') },
    setItem() { throw new Error('quota') },
  }
  assert.deepEqual(readMarks(unavailable, key), [])
  assert.equal(writeMarks(unavailable, key, [mark]), false)
})
