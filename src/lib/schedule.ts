import scheduleData from '../data/schedule.json'

export interface ScheduleData {
  updatedAt: string
  source: { workbook: string; sheet: string }
  days: Record<string, Record<string, string>>
}

export type WorkShift = 'A' | 'C' | 'D'

const SCHEDULE = scheduleData as ScheduleData

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatScheduleDate(date: Date): string {
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}

// 查询指定客服在某天的排班；无记录时返回 null
export function getScheduledShift(name: string, date: Date): string | null {
  if (!name) return null
  const day = SCHEDULE.days[formatScheduleDate(date)]
  const shift = day?.[name]
  if (!shift) return null
  return shift.trim().toUpperCase()
}

export function isWorkShift(value: string | null): value is WorkShift {
  return value === 'A' || value === 'C' || value === 'D'
}
