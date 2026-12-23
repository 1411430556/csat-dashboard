const SHANGHAI_TZ = 'Asia/Shanghai'
const DAY_MS = 24 * 60 * 60 * 1000
// Excel 1900 日期系统基准（序列号 1 对应 1900-01-01）
const EXCEL_EPOCH_UTC = Date.UTC(1899, 11, 30)

export const EMPLOYEE_HEADER = '员工信息'
export const EMPLOYEE_GROUP_PREFIX = '探探基础服务'
export const MANPOWER_PREFIX = '每日班务人力'

// 以 Asia/Shanghai 时区输出 YYYY-MM-DD
export function formatShanghaiDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SHANGHAI_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const map = {}
  parts.forEach(part => {
    if (part.type !== 'literal') map[part.type] = part.value
  })
  return map.year + '-' + map.month + '-' + map.day
}

export function addDays(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

function pad(value) {
  return String(value).padStart(2, '0')
}

function toDateKey(year, month, day) {
  return year + '-' + pad(month) + '-' + pad(day) + ''
}

function cellText(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') return String(value.value ?? '').trim()
  return String(value).trim()
}

// 解析日期单元格，返回 { month, day, explicitYear? }，无法识别时返回 null
export function parseDateCell(raw) {
  const text = cellText(raw)
  if (!text) return null

  const matched = text.match(/^(\d{4})[/\-年.](\d{1,2})[/\-月.](\d{1,2})日?$/)
  if (matched) {
    return validateDate(Number(matched[1]), Number(matched[2]), Number(matched[3]))
  }

  const shortMatched = text.match(/^(\d{1,2})[/\-](\d{1,2})$/)
  if (shortMatched) {
    return validateDate(null, Number(shortMatched[1]), Number(shortMatched[2]))
  }

  // Excel 日期序列号
  if (/^\d+(\.\d+)?$/.test(text)) {
    const serial = Number(text)
    if (serial > 20000 && serial < 80000) {
      const date = new Date(EXCEL_EPOCH_UTC + Math.floor(serial) * DAY_MS)
      return validateDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
    }
  }

  return null
}

function validateDate(year, month, day) {
  if (!Number.isInteger(month) || !Number.isInteger(day)) return null
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  if (year !== null && year !== undefined) return { month, day, explicitYear: year }
  return { month, day }
}

// 排班值归一化：去空白、去掉末尾「班」、字母转大写
export function normalizeShift(raw) {
  const text = cellText(raw).replace(/\s+/g, '')
  if (!text) return ''
  return text.replace(/班$/, '').toUpperCase()
}

// 根据参考日期为分块内的日期分配年份，支持跨年
function resolveBlockDates(dates, referenceKey) {
  if (dates.length === 0) return []
  const referenceYear = Number(referenceKey.slice(0, 4))
  const referenceTime = Date.parse(referenceKey + 'T00:00:00Z')

  function assignYears(startYear) {
    let year = startYear
    let prevMonth = null
    return dates.map(item => {
      if (item.explicitYear) {
        year = item.explicitYear
      } else if (prevMonth !== null && item.month < prevMonth) {
        year += 1
      }
      prevMonth = item.month
      return { colIndex: item.colIndex, dateKey: toDateKey(year, item.month, item.day) }
    })
  }

  const candidates = [referenceYear - 1, referenceYear, referenceYear + 1]
  let best = null
  candidates.forEach(startYear => {
    const assigned = assignYears(startYear)
    const times = assigned.map(item => Date.parse(item.dateKey + 'T00:00:00Z'))
    const start = Math.min(...times)
    const end = Math.max(...times)
    const distance =
      referenceTime < start ? start - referenceTime : referenceTime > end ? referenceTime - end : 0
    if (!best || distance < best.distance) best = { assigned, distance }
  })

  return best.assigned
}

// 解析二维矩阵：返回所有分块合并后的排班（后出现的分块覆盖先出现的分块）
export function parseScheduleMatrix(matrix, referenceKey = formatShanghaiDateKey()) {
  const days = {}
  let blockCount = 0
  let index = 0

  while (index < matrix.length) {
    const row = Array.isArray(matrix[index]) ? matrix[index] : []
    const isHeader = cellText(row[0]) === EMPLOYEE_HEADER || cellText(row[1]) === EMPLOYEE_HEADER
    if (!isHeader) {
      index += 1
      continue
    }

    blockCount += 1
    const dates = []
    for (let col = 3; col < row.length; col += 1) {
      const parsed = parseDateCell(row[col])
      if (parsed) dates.push({ colIndex: col, ...parsed })
    }
    const assignedDates = resolveBlockDates(dates, referenceKey)
    index += 1

    while (index < matrix.length) {
      const current = Array.isArray(matrix[index]) ? matrix[index] : []
      const first = cellText(current[0])
      const second = cellText(current[1])
      const third = cellText(current[2])

      if (
        first === EMPLOYEE_HEADER ||
        second === EMPLOYEE_HEADER ||
        first.includes(MANPOWER_PREFIX) ||
        second.includes(MANPOWER_PREFIX) ||
        third === EMPLOYEE_HEADER
      ) {
        break
      }

      const isEmployee = /^PQ\d+$/i.test(second) || first.includes(EMPLOYEE_GROUP_PREFIX)
      if (isEmployee && third) {
        assignedDates.forEach(({ colIndex, dateKey }) => {
          const shift = normalizeShift(current[colIndex])
          if (!shift) return
          if (!days[dateKey]) days[dateKey] = {}
          days[dateKey][third] = shift
        })
      }
      index += 1
    }
  }

  return { days, blockCount }
}

// 生成最终写入前端的班表文件内容
export function buildSchedule(
  matrix,
  {
    referenceDate = new Date(),
    rosterNames = [],
    beforeDays = 3,
    afterDays = 31,
    source = {},
    updatedAt = new Date(),
  } = {},
) {
  const referenceKey = formatShanghaiDateKey(referenceDate)
  const { days: allDays, blockCount } = parseScheduleMatrix(matrix, referenceKey)
  const startKey = addDays(referenceKey, -beforeDays)
  const endKey = addDays(referenceKey, afterDays)
  const rosterSet = new Set(rosterNames)

  const days = {}
  Object.keys(allDays)
    .sort()
    .forEach(dateKey => {
      if (dateKey < startKey || dateKey > endKey) return
      const people = allDays[dateKey]
      const filtered = {}
      Object.keys(people)
        .filter(name => rosterSet.size === 0 || rosterSet.has(name))
        .sort()
        .forEach(name => {
          filtered[name] = people[name]
        })
      if (Object.keys(filtered).length > 0) days[dateKey] = filtered
    })

  if (Object.keys(days).length === 0) {
    throw new Error('未解析到日期窗口内的排班数据，请检查班表结构、日期范围或 dws 登录状态')
  }

  return {
    schedule: {
      updatedAt: updatedAt.toISOString(),
      source,
      days,
    },
    stats: {
      referenceKey,
      blockCount,
      dateCount: Object.keys(days).length,
    },
  }
}
