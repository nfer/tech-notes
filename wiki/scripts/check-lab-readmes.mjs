import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const digits = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十']

function readmes(labRoot) {
  return readdirSync(labRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(labRoot, entry.name, 'README.md'))
    .filter((file) => existsSync(file))
    .sort()
}

function sections(lines, level) {
  const pattern = new RegExp(`^#{${level}}\\s+([^#].*)$`)
  return lines.flatMap((line, index) => {
    const match = line.match(pattern)
    return match ? [{ index, line: match[1].trim() }] : []
  })
}

function codeBlocks(body) {
  return [...body.matchAll(/```(?:bash|sh|shell)\r?\n([\s\S]*?)```/g)].map((match) => match[1])
}

function checkReadme(file, labRoot) {
  const text = readFileSync(file, 'utf8')
  const lines = text.split(/\r?\n/)
  const errors = []
  const title = text.match(/^---\r?\n[\s\S]*?^title:\s*(.+?)\s*$[\s\S]*?^---/m)?.[1]
  const h1 = sections(lines, 1)[0]
  const h2 = sections(lines, 2)
  const preparation = h2[0]
  const experiments = h2.filter(({ line }) => /^实验[一二三四五六七八九十]+：/.test(line))

  if (!title) errors.push('缺少 front-matter title')
  if (!h1) errors.push('缺少一级标题')
  if (title && h1 && title.trim() !== h1.line) errors.push(`一级标题与 title 不一致：${h1.line}`)
  if (!preparation || preparation.line !== '准备工作') errors.push('第一个二级章节必须是“准备工作”')
  if (experiments.length === 0) errors.push('缺少“实验一：...”章节')

  let expected = 0
  for (const experiment of experiments) {
    const match = experiment.line.match(/^实验([一二三四五六七八九十]+)：/)
    const actual = digits.indexOf(match[1])
    if (actual !== expected) errors.push(`实验编号不连续：期望实验${digits[expected]}，实际实验${match[1]}`)
    expected = actual + 1
    const next = h2.find(({ index }) => index > experiment.index)?.index ?? lines.length
    const body = lines.slice(experiment.index + 1, next).join('\n')
    const commands = codeBlocks(body)
    if (commands.length === 0) errors.push(`实验${match[1]}缺少 bash 运行命令代码块`)
    for (const command of commands) {
      for (const [, target] of command.matchAll(/\bnode\s+([^\s#]+\.(?:mjs|js))\b/g)) {
        if (!existsSync(resolve(labRoot, target))) errors.push(`实验${match[1]}引用的脚本不存在：${target}`)
      }
    }
    const output = body.indexOf('输出示例：')
    if (output < 0) {
      errors.push(`实验${match[1]}缺少“输出示例：”`)
      continue
    }
    const outputBody = body.slice(output)
    const outputFence = outputBody.match(/输出示例：\s*\r?\n```[\s\S]*?```([\s\S]*)/)
    if (!outputFence) errors.push(`实验${match[1]}缺少输出代码块`)
    else if (!outputFence[1].trim()) errors.push(`实验${match[1]}缺少输出后的结果解释`)
  }

  const extraSections = h2.filter(({ line }) => line !== '准备工作' && !/^实验[一二三四五六七八九十]+：/.test(line))
  for (const section of extraSections) errors.push(`存在模板外的二级章节：${section.line}`)
  return { file, errors }
}

export function checkLabReadmes(labRoot) {
  labRoot = resolve(labRoot)
  if (!existsSync(labRoot)) throw new Error(`Lab root not found: ${labRoot}`)
  return readmes(labRoot).map((file) => checkReadme(file, labRoot))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const labRoot = process.argv[2] ?? resolve(dirname(fileURLToPath(import.meta.url)), '../../lab/jwt')
  const results = checkLabReadmes(labRoot)
  let failed = 0
  for (const result of results) {
    const label = relative(process.cwd(), result.file)
    if (result.errors.length === 0) console.log(`PASS ${label}`)
    else {
      failed += 1
      console.log(`FAIL ${label}`)
      for (const error of result.errors) console.log(`  - ${error}`)
    }
  }
  console.log(`SUMMARY ${results.length - failed}/${results.length} passed`)
  process.exitCode = failed ? 1 : 0
}
