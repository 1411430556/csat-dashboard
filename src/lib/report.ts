import { formatPercentCompact } from './format'
import type { PersonStat } from './stats'

// 生成工作汇报文本：日期由调用方传入，便于跨天刷新与单独验证
export function buildReportText(
  person: PersonStat | null,
  shift: string | null,
  now: Date = new Date(),
): string {
  const title = now.getMonth() + 1 + '月' + now.getDate() + '日工作汇报'
  if (!person) return title

  return [
    title,
    '当日探探基础接通率截至当前：',
    (shift ? shift + '班' : '') + '服务量：' + person.services,
    '参评率：' + formatPercentCompact(person.commentRate),
    '满意度： ' + formatPercentCompact(person.satisfaction),
    '不满意个数：' + person.ratings[1],
    person.ratings[1] === 0 ? '不满意问题分布：/' : '不满意问题分布： ',
    '个人收件箱剩余工单量： ',
  ].join('\n')
}
