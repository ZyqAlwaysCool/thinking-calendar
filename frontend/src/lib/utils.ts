import {
  format,
  formatISO,
  getISOWeek,
  parseISO,
  startOfToday,
  subDays
} from 'date-fns'
import { zhCN } from 'date-fns/locale'
import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs))

export const getTodayDate = (): Date => startOfToday()

export const getTodayString = (): string => format(startOfToday(), 'yyyy-MM-dd')

export const getCurrentMonthString = (): string => format(startOfToday(), 'yyyy-MM')

export const getNowIsoString = (): string => formatISO(Date.now())

export const formatDateLabel = (dateString: string): string =>
  format(parseISO(dateString), 'yyyy年MM月dd日 EEEE', { locale: zhCN })

export const formatShortDate = (dateString: string): string =>
  format(parseISO(dateString), 'MM月dd日', { locale: zhCN })

export const formatMonthLabel = (date: Date): string =>
  format(date, 'yyyy年M月', { locale: zhCN })

export const formatWeekdayShort = (dateString: string): string =>
  format(parseISO(dateString), 'EEE', { locale: zhCN })

export const formatWeekLabel = (dateString: string): string => {
  const week = getISOWeek(parseISO(dateString))
  return `第 ${week} 周`
}

export const formatRangeLabel = (start: string, end: string): string => {
  const startDate = parseISO(start)
  const endDate = parseISO(end)
  const sameMonth = format(startDate, 'yyyyMM') === format(endDate, 'yyyyMM')
  if (sameMonth) {
    return `${format(startDate, 'yyyy年MM月dd日', { locale: zhCN })} - ${format(endDate, 'dd日', { locale: zhCN })}`
  }
  return `${format(startDate, 'yyyy年MM月dd日', { locale: zhCN })} - ${format(endDate, 'yyyy年MM月dd日', { locale: zhCN })}`
}

export const formatTime = (dateString: string): string =>
  format(parseISO(dateString), 'HH:mm', { locale: zhCN })

export const formatDateTime = (dateString: string): string =>
  format(parseISO(dateString), 'yyyy-MM-dd HH:mm', { locale: zhCN })

// 将 Markdown 文本压缩为适合卡片预览的纯文本摘要
export const extractPlainExcerpt = (markdown: string, maxLength = 120): string => {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[>\-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/[*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (plain.length <= maxLength) return plain
  return `${plain.slice(0, maxLength)}…`
}

// 统计有效字符数（去除常见 Markdown 符号与空白）
export const countContentChars = (markdown: string): number => {
  const plain = markdown
    .replace(/[#>*`~\-_[\]()]/g, '')
    .replace(/\s+/g, '')
  return plain.length
}

// 计算截至今天（或昨天）的连续记录天数
export const computeCurrentStreak = (dates: string[]): number => {
  if (dates.length === 0) return 0
  const dateSet = new Set(dates)
  const today = startOfToday()
  let cursor = dateSet.has(format(today, 'yyyy-MM-dd')) ? today : subDays(today, 1)
  let streak = 0
  while (dateSet.has(format(cursor, 'yyyy-MM-dd'))) {
    streak += 1
    cursor = subDays(cursor, 1)
  }
  return streak
}
