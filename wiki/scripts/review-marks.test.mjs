import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  reviewEnabled, reviewStorageKey, createMark, resolveMarks, readMarks, writeMarks,
} from '../docs/.vitepress/theme/review-marks.mjs'

function localStore() {
  const values = new Map()
  return {
    get length() { return values.size },
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => values.delete(key),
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

test('审核整个块，拒绝空白、缺失和歧义块', () => {
  assert.equal(createMark(['First.', 'Second.'], 1), 'Second.')
  assert.equal(createMark(['same', 'same'], 0), null)
  assert.equal(createMark(['  '], 0), null)
  assert.equal(createMark([], 1), null)
})

test('旧版局部圈选不会恢复为整块审核', () => {
  const storage = localStore()
  const path = '/fixture/a.html'
  const legacy = { block: 'First sentence. Second.', start: 0, end: 5, quote: 'First' }
  storage.setItem('wiki-review:v1:' + path, JSON.stringify({ version: 1, marks: [legacy] }))
  assert.deepEqual(readMarks(storage, reviewStorageKey(path)), [])
})

test('开关动作保留审核记录，存储失败不能声称持久开启', () => {
  const storage = localStore()
  const key = reviewStorageKey('/fixture/a.html')
  const mark = createMark(['Reviewed sentence.'], 0)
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

test('刷新、无关段落插入和调序保留整块审核', () => {
  const blocks = ['First paragraph.', 'Reviewed sentence.', 'Last paragraph.']
  const mark = createMark(blocks, 1)
  assert.deepEqual(resolveMarks(blocks, [mark]), [{ mark, blockIndex: 1 }])
  assert.deepEqual(resolveMarks(['New paragraph.', blocks[2], blocks[1]], [mark]),
    [{ mark, blockIndex: 2 }])
})

test('修改、删除或重复段落撤销标记，不迁移到相似文字', () => {
  const mark = createMark(['Reviewed sentence.'], 0)
  for (const blocks of [[], ['Changed sentence.'], ['Reviewed sentence!'],
    ['Reviewed sentence.', 'Reviewed sentence.']]) {
    assert.deepEqual(resolveMarks(blocks, [mark]), [])
  }
})

test('逐块恢复，忽略损坏记录和重复记录', () => {
  const blocks = ['First paragraph.', 'Second paragraph.']
  const first = createMark(blocks, 0)
  const second = createMark(blocks, 1)
  assert.deepEqual(resolveMarks(blocks, [first, null, {}, first, second]),
    [{ mark: first, blockIndex: 0 }, { mark: second, blockIndex: 1 }])
})

test('本地存储隔离页面并拒绝未知格式，写入失败明确返回', () => {
  const values = new Map()
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }
  const key = reviewStorageKey('/fixture/a.html')
  const mark = createMark(['Reviewed sentence.'], 0)
  assert.equal(writeMarks(storage, key, [mark]), true)
  assert.deepEqual(readMarks(storage, key), [mark])
  assert.deepEqual(readMarks(storage, reviewStorageKey('/fixture/b.html')), [])
  for (const value of ['{', 'null', '[]', '{"version":3,"marks":["unexpected"]}',
    '{"version":2,"marks":[{}]}']) {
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

test('块按钮以文字提示确认结果和取消操作', async () => {
  const { reviewButtonText } = await import('../docs/.vitepress/theme/review-dom.mjs')
  const idle = { reviewed: false, confirmed: false, duplicate: false }
  assert.equal(reviewButtonText(idle), '审核通过')
  assert.equal(reviewButtonText({ ...idle, reviewed: true, confirmed: true }), '已审核')
  assert.equal(reviewButtonText({ ...idle, reviewed: true }), '取消审核')
  assert.equal(reviewButtonText({ ...idle, duplicate: true }), '内容重复')
})

test('按视口和侧栏的实际空隙放置按钮，留足 8px 间距', async () => {
  const { reviewButtonFits } = await import('../docs/.vitepress/theme/review-dom.mjs')
  const rect = { left: 900, right: 1124 }
  assert.equal(reviewButtonFits(826, 66, 1280, rect), true)
  assert.equal(reviewButtonFits(827, 66, 1280, rect), false)
  assert.equal(reviewButtonFits(826, 66, 899, null), false)
  assert.equal(reviewButtonFits(826, 66, 900, { left: 100, right: 300 }), true)
})

test('clear 一次清空当前 Wiki 的新旧标记，保留开关和其他站点数据', () => {
  for (const mode of ['1', '0']) {
    const storage = localStore()
    reviewEnabled('?review=' + mode, storage)
    const old = 'wiki-review:v1:/notes/a.html'
    const current = reviewStorageKey('/notes/b.html')
    const other = reviewStorageKey('/notes-extra/c.html')
    for (const key of [old, current, other, 'theme']) storage.setItem(key, 'fixture')
    const url = new URL('https://example.org/notes/?x=1&review=clear#one')
    const options = { base: '/notes/', onCleared: () => url.searchParams.delete('review') }
    reviewEnabled('?review=clear&review=0', storage, options)
    assert.equal(storage.getItem(old), 'fixture')
    assert.equal(reviewEnabled(url.search, storage, options), mode === '1')
    assert.equal(url.search + url.hash, '?x=1#one')
    assert.equal(storage.getItem(old), null)
    assert.equal(storage.getItem(current), null)
    assert.equal(storage.getItem(other), 'fixture')
    assert.equal(storage.getItem('theme'), 'fixture')
    storage.setItem(current, 'new')
    reviewEnabled(url.search, storage, options)
    assert.equal(storage.getItem(current), 'new')
  }
})
