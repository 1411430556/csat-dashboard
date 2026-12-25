import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addDays,
  buildSchedule,
  formatShanghaiDateKey,
  normalizeShift,
  parseDateCell,
  parseScheduleMatrix,
} from '../scripts/schedule-parser.mjs'

const REFERENCE_DATE = new Date('2026-12-23T04:00:00Z')
const ROSTER = ['王兰', '张横舟']

function makeMatrix() {
  const rows = []
  rows[0] = ['员工信息', '', '', '12/16', '12/17', '12/18', '12/19']
  rows[1] = ['组别', '工号', '姓名', '周三', '周四', '周五', '周六']
  rows[2] = ['探探基础服务', 'PQ205410', '王兰', 'A', '休', '节', '年']
  rows[3] = ['探探基础服务', 'PQ206801', '张横舟', 'D', '', 'a', 'C']
  rows[4] = ['探探基础服务', 'PQ999999', '李四', 'A', 'A', 'A', 'A']

  // 第二个分块与第一个分块重叠 12/18-12/19，并跨越到次年 1 月
  rows[5] = ['员工信息', '', '', '12/18', '12/19', '12/31', '1/1', '1/2']
  rows[6] = ['组别', '工号', '姓名', '周五', '周六', '周四', '周五', '周六']
  rows[7] = ['探探基础服务', 'PQ205410', '王兰', 'C', 'D', 'A', '休', 'C']
  rows[8] = ['探探基础服务', 'PQ206801', '张横舟', 'D', 'A', '节', 'C', '']
  rows[9] = ['每日班务人力', '', '', '2', '2', '2', '2', '2']
  rows[10] = ['探探基础服务', 'PQ206801', '张横舟', 'D', 'D', 'D', 'D', 'D']
  return rows
}

test('parseDateCell 支持 M/D、完整日期与 Excel 序列号', () => {
  assert.deepEqual(parseDateCell('12/16'), { month: 12, day: 16 })
  assert.deepEqual(parseDateCell('2026/7/1'), { month: 7, day: 1, explicitYear: 2026 })
  assert.deepEqual(parseDateCell(45292), { month: 1, day: 1, explicitYear: 2024 })
  assert.equal(parseDateCell('周三'), null)
  assert.equal(parseDateCell(''), null)
})

test('normalizeShift 归一化班次文本', () => {
  assert.equal(normalizeShift(' a '), 'A')
  assert.equal(normalizeShift('C班'), 'C')
  assert.equal(normalizeShift('休'), '休')
  assert.equal(normalizeShift(''), '')
})

test('日期工具按自然日计算', () => {
  assert.equal(formatShanghaiDateKey(REFERENCE_DATE), '2026-12-23')
  assert.equal(addDays('2026-12-23', 31), '2027-01-23')
  assert.equal(addDays('2026-12-23', -3), '2026-12-20')
})

test('分块解析：后出现的分块覆盖重叠日期，跨年推断正确', () => {
  const { days, blockCount } = parseScheduleMatrix(makeMatrix(), '2026-12-23')
  assert.equal(blockCount, 2)
  assert.equal(days['2026-12-16']['王兰'], 'A')
  assert.equal(days['2026-12-17']['王兰'], '休')
  // 第二个分块覆盖 12/18、12/19
  assert.equal(days['2026-12-18']['王兰'], 'C')
  assert.equal(days['2026-12-19']['王兰'], 'D')
  assert.equal(days['2026-12-18']['张横舟'], 'D')
  assert.equal(days['2026-12-19']['张横舟'], 'A')
  // 跨年
  assert.equal(days['2026-12-31']['王兰'], 'A')
  assert.equal(days['2027-01-01']['王兰'], '休')
  assert.equal(days['2027-01-02']['王兰'], 'C')
  assert.equal(days['2026-12-31']['张横舟'], '节')
  assert.equal(days['2026-12-17']['张横舟'], undefined)
  // 「每日班务人力」之后的行不再解析
  assert.equal(days['2027-01-02']['张横舟'], undefined)
})

test('buildSchedule 只保留名单内客服与日期窗口内数据', () => {
  const { schedule, stats } = buildSchedule(makeMatrix(), {
    referenceDate: REFERENCE_DATE,
    rosterNames: ROSTER,
    beforeDays: 10,
    afterDays: 31,
    source: { workbook: '测试表', sheet: '班表-1' },
    updatedAt: REFERENCE_DATE,
  })
  assert.equal(stats.blockCount, 2)
  assert.deepEqual(Object.keys(schedule.days['2026-12-18']).sort(), ROSTER.slice().sort())
  assert.equal(schedule.days['2026-12-18']['李四'], undefined)
  assert.ok(schedule.days['2027-01-02'])
  assert.ok(
    !schedule.days['2026-12-16'] ||
      Object.keys(schedule.days['2026-12-16']).every(name => ROSTER.includes(name)),
  )

  const windowed = buildSchedule(makeMatrix(), {
    referenceDate: REFERENCE_DATE,
    rosterNames: ROSTER,
    beforeDays: 3,
    afterDays: 31,
    updatedAt: REFERENCE_DATE,
  })
  assert.equal(windowed.schedule.days['2026-12-16'], undefined)
  assert.equal(windowed.schedule.days['2026-12-17'], undefined)
  assert.ok(windowed.schedule.days['2026-12-31'])
})

test('窗口内无数据时抛出错误', () => {
  assert.throws(
    () =>
      buildSchedule([], {
        referenceDate: REFERENCE_DATE,
        rosterNames: ROSTER,
      }),
    /未解析到日期窗口内的排班数据/,
  )
})
