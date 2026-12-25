import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// 班表数据源与同步配置：表格结构或参与匹配的名单变化时修改此文件
export const WORKBOOK_ID = 'ZX6GRezwJl7ZoLDLCRRKgam0VdqbropQ'
export const WORKBOOK_NAME = '探探-实时班务安排2026'
export const SHEET_ID = 'st-c2846266-149059'
export const SHEET_NAME = '班表-1'

// 参与匹配的固定名单与前端共用 src/data/roster.json（由 src/lib/constants.ts 导出为 ROSTER）
const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const roster = JSON.parse(readFileSync(resolve(ROOT_DIR, 'src/data/roster.json'), 'utf8'))
export const ROSTER_NAMES = roster.map(item => item.name)

// 读取范围：A1:AJ{MAX_ROW}，按 CHUNK_ROWS 分块避免单次读取单元格过多
export const MAX_ROW = 400
export const MAX_COL = 'AJ'
export const CHUNK_ROWS = 100

export const OUTPUT_FILE = 'src/data/schedule.json'

// 只导出参考日期前后一段时间内的排班，避免公开整张班表的全部历史数据
export const WINDOW_BEFORE_DAYS = 3
export const WINDOW_AFTER_DAYS = 31
