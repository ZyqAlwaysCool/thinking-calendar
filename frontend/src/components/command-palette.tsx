'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { format, startOfToday, subDays } from 'date-fns'
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  FileText,
  History,
  LayoutDashboard,
  Moon,
  Search,
  Settings,
  Sun
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { COMMAND_TEXT, NAV_LABELS, PAGE_TEXT } from '@/lib/constants'
import { cn, extractPlainExcerpt, formatDateLabel, formatRangeLabel } from '@/lib/utils'
import { useLogStore } from '@/stores/use-log-store'
import { useReportStore } from '@/stores/use-report-store'
import { useDarkMode } from '@/app/providers'

type CommandPaletteProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const pageItems = [
  { href: '/today', label: NAV_LABELS.today, icon: CalendarDays },
  { href: '/history', label: NAV_LABELS.history, icon: History },
  { href: '/dashboard', label: NAV_LABELS.dashboard, icon: LayoutDashboard },
  { href: '/reports', label: NAV_LABELS.reports, icon: FileText },
  { href: '/attendance', label: NAV_LABELS.attendance, icon: ClipboardCheck },
  { href: '/settings', label: NAV_LABELS.settings, icon: Settings }
]

export const CommandPalette = ({ open, onOpenChange }: CommandPaletteProps) => {
  const router = useRouter()
  const { dark, toggle } = useDarkMode()
  const { logs, fetchLogs } = useLogStore()
  const { reports, fetchReports } = useReportStore()
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    if (logs.length === 0) void fetchLogs(true).catch(() => {})
    if (reports.length === 0) void fetchReports(true).catch(() => {})
  }, [open, logs.length, reports.length, fetchLogs, fetchReports])

  const normalized = query.trim().toLowerCase()

  const filteredPages = useMemo(() => {
    if (!normalized) return pageItems
    return pageItems.filter(item => item.label.toLowerCase().includes(normalized))
  }, [normalized])

  const matchedRecords = useMemo(() => {
    const sorted = [...logs].sort((a, b) => (a.date < b.date ? 1 : -1))
    if (!normalized) return sorted.slice(0, 4)
    return sorted
      .filter(item => item.date.includes(normalized) || item.content.toLowerCase().includes(normalized))
      .slice(0, 6)
  }, [logs, normalized])

  const matchedReports = useMemo(() => {
    const sorted = [...reports].sort((a, b) => (a.endDate < b.endDate ? 1 : -1))
    if (!normalized) return sorted.slice(0, 3)
    return sorted
      .filter(
        item =>
          item.title.toLowerCase().includes(normalized) ||
          item.content.toLowerCase().includes(normalized) ||
          item.startDate.includes(normalized)
      )
      .slice(0, 5)
  }, [reports, normalized])

  const navigateTo = (href: string) => {
    onOpenChange(false)
    router.push(href)
  }

  const yesterdayStr = format(subDays(startOfToday(), 1), 'yyyy-MM-dd')

  const quickActions = [
    {
      id: 'today',
      label: COMMAND_TEXT.actionToday,
      icon: CalendarDays,
      onRun: () => navigateTo('/today')
    },
    {
      id: 'yesterday',
      label: COMMAND_TEXT.actionYesterday,
      icon: History,
      onRun: () => navigateTo(`/history?date=${yesterdayStr}`)
    },
    {
      id: 'new-report',
      label: COMMAND_TEXT.actionNewReport,
      icon: FileText,
      onRun: () => navigateTo('/reports')
    },
    {
      id: 'toggle-theme',
      label: COMMAND_TEXT.actionToggleTheme,
      icon: dark ? Sun : Moon,
      onRun: () => {
        toggle()
        onOpenChange(false)
      }
    }
  ].filter(action => !normalized || action.label.toLowerCase().includes(normalized))

  const hasAny =
    filteredPages.length > 0 || quickActions.length > 0 || matchedRecords.length > 0 || matchedReports.length > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[600px] overflow-hidden p-0">
        <DialogTitle className="sr-only">{COMMAND_TEXT.title}</DialogTitle>
        <div className="flex items-center gap-3 border-b border-gray-200/80 px-4 py-3 dark:border-gray-800">
          <Search className="h-4 w-4 shrink-0 text-gray-400" />
          <Input
            autoFocus
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder={COMMAND_TEXT.placeholder}
            className="h-9 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
          <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
            ESC
          </Badge>
        </div>

        <div className="max-h-[62vh] space-y-5 overflow-y-auto px-3 py-4">
          {!hasAny ? (
            <div className="py-12 text-center text-sm text-gray-400 dark:text-gray-500">{COMMAND_TEXT.empty}</div>
          ) : null}

          {quickActions.length > 0 ? (
            <div>
              <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                {COMMAND_TEXT.sectionActions}
              </div>
              <div className="space-y-0.5">
                {quickActions.map(action => {
                  const Icon = action.icon
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onClick={action.onRun}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm',
                        'text-gray-700 hover:bg-gray-100 hover:text-gray-950 hover:scale-[1.01]',
                        'dark:text-gray-200 dark:hover:bg-gray-900 dark:hover:text-gray-50 transition-all duration-200'
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-gray-400" />
                        <span>{action.label}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-gray-300 dark:text-gray-600" />
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          {filteredPages.length > 0 ? (
            <div>
              <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                {COMMAND_TEXT.sectionPages}
              </div>
              <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {filteredPages.map(page => {
                  const Icon = page.icon
                  return (
                    <button
                      key={page.href}
                      type="button"
                      onClick={() => navigateTo(page.href)}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border border-transparent px-2.5 py-2 text-left text-sm',
                        'text-gray-700 hover:border-gray-200 hover:bg-gray-50 hover:text-gray-950 hover:scale-105',
                        'dark:text-gray-200 dark:hover:border-gray-800 dark:hover:bg-gray-900 dark:hover:text-gray-50',
                        'transition-all duration-200'
                      )}
                    >
                      <Icon className="h-4 w-4 text-gray-400" />
                      <span>{page.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          {matchedRecords.length > 0 ? (
            <div>
              <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                {COMMAND_TEXT.sectionRecords}
              </div>
              <div className="space-y-1">
                {matchedRecords.map(record => (
                  <button
                    key={record.id || record.date}
                    type="button"
                    onClick={() => navigateTo(`/history?date=${record.date}`)}
                    className={cn(
                      'block w-full rounded-lg px-2.5 py-2 text-left hover:bg-gray-100',
                      'dark:hover:bg-gray-900 transition-colors duration-150'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-gray-900 dark:text-gray-100">
                        {formatDateLabel(record.date)}
                      </span>
                      <span className="text-[11px] text-gray-400">{record.date}</span>
                    </div>
                    <p className="mt-1 truncate text-xs text-gray-500 dark:text-gray-400">
                      {extractPlainExcerpt(record.content, 80) || PAGE_TEXT.emptyLog}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {matchedReports.length > 0 ? (
            <div>
              <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                {COMMAND_TEXT.sectionReports}
              </div>
              <div className="space-y-1">
                {matchedReports.map(report => (
                  <button
                    key={report.id}
                    type="button"
                    onClick={() => navigateTo(`/reports?id=${report.id}`)}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left',
                      'hover:bg-gray-100 dark:hover:bg-gray-900 transition-colors duration-150'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-gray-900 dark:text-gray-100">
                        {report.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-gray-400">
                        {formatRangeLabel(report.startDate, report.endDate)}
                      </div>
                    </div>
                    <Badge variant={report.confirmed ? 'default' : 'outline'} className="shrink-0 text-[11px]">
                      {report.confirmed ? PAGE_TEXT.confirmed : PAGE_TEXT.unconfirmed}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-gray-200/80 bg-gray-50/70 px-4 py-2.5 text-[11px] text-gray-400 dark:border-gray-800 dark:bg-gray-900/50 dark:text-gray-500">
          <span>{COMMAND_TEXT.hintNavigate}</span>
          <span>{COMMAND_TEXT.hintClose}</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
