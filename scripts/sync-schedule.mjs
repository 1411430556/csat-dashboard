import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CHUNK_ROWS,
  MAX_COL,
  MAX_ROW,
  OUTPUT_FILE,
  ROSTER_NAMES,
  SHEET_ID,
  SHEET_NAME,
  WINDOW_AFTER_DAYS,
  WINDOW_BEFORE_DAYS,
  WORKBOOK_ID,
  WORKBOOK_NAME,
} from './schedule-config.mjs'
import { buildSchedule, formatShanghaiDateKey } from './schedule-parser.mjs'

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dryRun = process.argv.includes('--dry-run')

// 查找 dws 可执行文件：IDE 的 cmd 终端可能未把钉钉插件的 bin 目录加入 PATH，
// 因此优先使用 DWS_BIN，其次查找本机钉钉插件目录中最新版本的 dws
function resolveDwsCommand() {
  if (process.env.DWS_BIN) return process.env.DWS_BIN

  const pluginRoots = [
    join(homedir(), '.trae-cn', 'plugins', 'trae-remote-official', 'dingtalk'),
    join(homedir(), '.trae', 'plugins', 'trae-remote-official', 'dingtalk'),
  ]
  const exeNames = process.platform === 'win32' ? ['dws.exe', 'dws.cmd', 'dws'] : ['dws']

  for (const pluginRoot of pluginRoots) {
    if (!existsSync(pluginRoot)) continue
    const versionDirs = readdirSync(pluginRoot)
      .map(name => join(pluginRoot, name))
      .filter(path => {
        try {
          return statSync(path).isDirectory()
        } catch {
          return false
        }
      })
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)

    for (const versionDir of versionDirs) {
      for (const exeName of exeNames) {
        const candidate = join(versionDir, 'bin', exeName)
        if (existsSync(candidate)) return candidate
      }
    }
  }

  return process.platform === 'win32' ? 'dws.exe' : 'dws'
}

const DWS_COMMAND = resolveDwsCommand()

function parseJsonOutput(stdout) {
  const text = String(stdout ?? '').trim()
  try {
    return JSON.parse(text)
  } catch {
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1))
      } catch {
        // 继续抛出统一错误
      }
    }
    throw new Error('dws 返回的内容不是合法 JSON：' + text.slice(0, 200))
  }
}

function readRange(range) {
  const args = [
    'sheet',
    'range',
    'read',
    '--node',
    WORKBOOK_ID,
    '--sheet-id',
    SHEET_ID,
    '--range',
    range,
    '--value-render-option',
    'formatted_value',
    '--format',
    'json',
  ]

  let stdout = ''
  try {
    stdout = execFileSync(DWS_COMMAND, args, { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 })
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(
        '未找到 dws 命令，请确认已安装钉钉插件并登录（dws auth login），或通过环境变量 DWS_BIN 指定 dws 路径',
      )
    }
    const detail = [error.stderr, error.stdout].filter(Boolean).join('\n').trim()
    throw new Error('调用 dws 读取 ' + range + ' 失败：' + (detail || error.message))
  }

  const payload = parseJsonOutput(stdout)
  if (!payload.success) {
    throw new Error(
      'dws 读取 ' + range + ' 失败：' + (payload.message || JSON.stringify(payload).slice(0, 300)),
    )
  }
  return Array.isArray(payload.cells) ? payload.cells : []
}

function fetchMatrix() {
  const matrix = []
  for (let startRow = 1; startRow <= MAX_ROW; startRow += CHUNK_ROWS) {
    const endRow = Math.min(startRow + CHUNK_ROWS - 1, MAX_ROW)
    const range = 'A' + startRow + ':' + MAX_COL + endRow
    const cells = readRange(range)
    const rows = cells.map(row =>
      (Array.isArray(row) ? row : []).map(cell => {
        if (cell === null || cell === undefined) return ''
        if (typeof cell === 'object') return String(cell.value ?? '').trim()
        return String(cell).trim()
      }),
    )
    rows.forEach((row, offset) => {
      matrix[startRow - 1 + offset] = row
    })
    const hasContent = rows.some(row => row.some(value => value !== ''))
    if (!hasContent) break
  }
  return matrix
}

function main() {
  console.log('正在通过 dws 读取「' + WORKBOOK_NAME + ' / ' + SHEET_NAME + '」...')
  const matrix = fetchMatrix()
  const referenceDate = new Date()
  const { schedule, stats } = buildSchedule(matrix, {
    referenceDate,
    rosterNames: ROSTER_NAMES,
    beforeDays: WINDOW_BEFORE_DAYS,
    afterDays: WINDOW_AFTER_DAYS,
    source: { workbook: WORKBOOK_NAME, sheet: SHEET_NAME },
  })

  const todayKey = formatShanghaiDateKey(referenceDate)
  const todaySchedule = schedule.days[todayKey] ?? {}
  console.log('分块数：' + stats.blockCount + '，导出日期数：' + stats.dateCount)
  const todayText = Object.keys(todaySchedule)
    .map(name => name + ' ' + todaySchedule[name])
    .join('、')
  console.log('今日（' + todayKey + '）排班：' + (todayText || '无匹配记录'))

  if (dryRun) {
    console.log('dry-run：未写入 ' + OUTPUT_FILE)
    return
  }

  const outputPath = resolve(ROOT_DIR, OUTPUT_FILE)
  mkdirSync(dirname(outputPath), { recursive: true })
  writeFileSync(outputPath, JSON.stringify(schedule, null, 2) + '\n', 'utf8')
  console.log('已写入 ' + OUTPUT_FILE)
}

try {
  main()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
