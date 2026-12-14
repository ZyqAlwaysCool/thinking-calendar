'use client'

import { useEffect, useMemo, useState } from 'react'
import { format, isAfter, isSameMonth, parseISO } from 'date-fns'
import { type DayContentProps } from 'react-day-picker'
import ReactMarkdown from 'react-markdown'
import { toast } from 'react-hot-toast'
import { CalendarDays, Download, RotateCcw, Search, X } from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { PageHeader } from '@/components/page-header'
import { RecordEditorDrawer } from '@/components/record-editor-drawer'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { PAGE_TEXT } from '@/lib/constants'
import {
  cn,
  countContentChars,
  formatDateLabel,
  formatMonthLabel,
  formatShortDate,
  formatTime,
  getTodayDate
} from '@/lib/utils'
import { useLogStore } from '@/stores/use-log-store'
import { downloadMarkdown } from '@/lib/download-markdown'

const HistoryPage = () => {
  const todayDate = useMemo(() => getTodayDate(), [])
  const { logs, fetchLogs, loading } = useLogStore()
  const [displayMonth, setDisplayMonth] = useState<Date>(todayDate)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [activeDate, setActiveDate] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const hasCache = useLogStore.getState().logs.length > 0
    void fetchLogs(hasCache).catch(() => {})
  }, [fetchLogs])

  useEffect(() => {
    const dateParam = new URLSearchParams(window.location.search).get('date')
    if (!dateParam || !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return
    const parsed = parseISO(dateParam)
    if (isAfter(parsed, todayDate)) return
    setDisplayMonth(parsed)
    setActiveDate(dateParam)
    setDrawerOpen(true)
  }, [todayDate])

  const recordedDates = useMemo(() => logs.map(item => parseISO(item.date)), [logs])
  const logMap = useMemo(() => new Map(logs.map(item => [item.date, item])), [logs])
  const sortedLogs = useMemo(() => [...logs].sort((a, b) => (a.date < b.date ? 1 : -1)), [logs])

  const monthLogs = useMemo(
    () => sortedLogs.filter(item => isSameMonth(parseISO(item.date), displayMonth)),
    [sortedLogs, displayMonth]
  )

  const visibleLogs = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return monthLogs
    return sortedLogs.filter(
      item => item.date.includes(normalized) || item.content.toLowerCase().includes(normalized)
    )
  }, [query, monthLogs, sortedLogs])

  const openEditorForDate = (dateStr: string) => {
    const parsed = parseISO(dateStr)
    if (isAfter(parsed, todayDate)) {
      toast.error(PAGE_TEXT.futureDateForbidden)
      return
    }
    setDisplayMonth(parsed)
    setActiveDate(dateStr)
    setDrawerOpen(true)
  }

  const handleCalendarSelect = (date?: Date) => {
    if (!date) return
    openEditorForDate(format(date, 'yyyy-MM-dd'))
  }

  const handleExportRecords = () => {
    const markdown = sortedLogs
      .map(item => `# ${formatDateLabel(item.date)}\n\n${item.content}`)
      .join('\n\n---\n\n')
    downloadMarkdown(PAGE_TEXT.historyExportFilename, markdown)
    toast.success(PAGE_TEXT.exportSuccess)
  }

  const selectedDateObj = activeDate ? parseISO(activeDate) : undefined
  const isCurrentMonth = isSameMonth(displayMonth, todayDate)

  return (
    <PageShell>
      <PageHeader
        eyebrow={PAGE_TEXT.historyEyebrow}
        title={PAGE_TEXT.historyTitle}
        description={PAGE_TEXT.historyDescription}
        action={
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={handleExportRecords}
            disabled={logs.length === 0}
          >
            <Download className="h-4 w-4" />
            {PAGE_TEXT.historyExportAction}
          </Button>
        }
      />

      <div className="mb-7 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder={PAGE_TEXT.searchRecords}
            aria-label={PAGE_TEXT.searchRecords}
            className="pl-10 pr-9"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={PAGE_TEXT.searchClear}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200 transition-colors duration-150"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        {!isCurrentMonth && !query.trim() ? (
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setDisplayMonth(todayDate)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {PAGE_TEXT.historyBackCurrentMonth}
          </Button>
        ) : null}
      </div>

      {loading ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_312px]">
          <div className="space-y-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
          <Skeleton className="h-[380px] w-full" />
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_312px]">
          <section className="min-w-0">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {query.trim() ? PAGE_TEXT.historySearchResultTitle : formatMonthLabel(displayMonth)}
                </h2>
                <Badge variant="secondary">
                  {visibleLogs.length} {PAGE_TEXT.recordUnit}
                </Badge>
              </div>
            </div>

            {visibleLogs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 bg-white px-6 py-16 text-center text-sm text-gray-400 dark:border-gray-800 dark:bg-gray-900/40 dark:text-gray-500">
                {query.trim() ? PAGE_TEXT.noSearchResults : PAGE_TEXT.noLog}
              </div>
            ) : (
              <div className="space-y-3">
                {visibleLogs.map(item => (
                  <button
                    key={item.id || item.date}
                    type="button"
                    onClick={() => openEditorForDate(item.date)}
                    className={cn(
                      'group block w-full rounded-xl border border-gray-200/90 bg-white p-5 text-left shadow-subtle',
                      'hover:border-gray-300 hover:shadow-card dark:border-gray-800 dark:bg-gray-900/60',
                      'dark:hover:border-gray-700 transition-all duration-200'
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3 dark:border-gray-800/80">
                      <div className="flex items-center gap-2.5">
                        <Badge variant="default" className="font-mono text-[11px]">
                          {formatShortDate(item.date)}
                        </Badge>
                        <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                          {formatDateLabel(item.date)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-400 dark:text-gray-500">
                        <span>
                          {countContentChars(item.content)} {PAGE_TEXT.wordUnit}
                        </span>
                        <span>
                          {formatTime(item.updatedAt)} {PAGE_TEXT.lastUpdated}
                        </span>
                      </div>
                    </div>
                    <div className="prose prose-sm prose-gray mt-3 max-w-none overflow-hidden text-gray-600 line-clamp-3 dark:prose-invert dark:text-gray-300">
                      <ReactMarkdown>{item.content || PAGE_TEXT.emptyLog}</ReactMarkdown>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
            <div className="rounded-xl border border-gray-200/90 bg-white p-4 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                  {PAGE_TEXT.historyMonthSummary}
                </span>
                <span className="text-xs text-gray-400">{formatMonthLabel(displayMonth)}</span>
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-semibold tracking-tight text-gray-950 dark:text-gray-50">
                  {monthLogs.length}
                </span>
                <span className="text-xs text-gray-400">{PAGE_TEXT.dayUnit}</span>
              </div>
            </div>

            <div>
              <div className="mb-2.5 flex items-center gap-2 px-1 text-xs font-medium text-gray-500 dark:text-gray-400">
                <CalendarDays className="h-3.5 w-3.5" />
                {PAGE_TEXT.historyCalendarTitle}
              </div>
              <Calendar
                mode="single"
                selected={selectedDateObj}
                month={displayMonth}
                onMonthChange={month => setDisplayMonth(month ?? todayDate)}
                onSelect={handleCalendarSelect}
                disabled={{ after: todayDate }}
                components={{
                  DayContent: ({ date }: DayContentProps) => {
                    const hasLog = logMap.has(format(date, 'yyyy-MM-dd'))
                    return (
                      <div className="relative flex h-9 w-9 items-center justify-center">
                        <span>{date.getDate()}</span>
                        {hasLog ? (
                          <span className="absolute bottom-1 h-1 w-1 rounded-full bg-current opacity-80" />
                        ) : null}
                      </div>
                    )
                  }
                }}
                modifiers={{ recorded: recordedDates }}
              />
            </div>
          </aside>
        </div>
      )}

      <RecordEditorDrawer
        open={drawerOpen}
        date={activeDate}
        onDateChange={nextDate => {
          setActiveDate(nextDate)
          setDisplayMonth(parseISO(nextDate))
        }}
        onClose={() => {
          setDrawerOpen(false)
          setActiveDate('')
        }}
        onDeleted={async () => {
          await fetchLogs(true)
        }}
      />
    </PageShell>
  )
}

export default HistoryPage
