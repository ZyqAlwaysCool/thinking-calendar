'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek
} from 'date-fns'
import { toast } from 'react-hot-toast'
import { ChevronLeft, ChevronRight, Flame, RotateCcw } from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { PageHeader } from '@/components/page-header'
import { RecordEditorDrawer } from '@/components/record-editor-drawer'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { PAGE_TEXT } from '@/lib/constants'
import {
  cn,
  computeCurrentStreak,
  extractPlainExcerpt,
  formatMonthLabel,
  getTodayDate
} from '@/lib/utils'
import { useLogStore } from '@/stores/use-log-store'
import { useDashboardStore } from '@/stores/use-dashboard-store'

const DashboardPage = () => {
  const todayDate = useMemo(() => getTodayDate(), [])
  const [displayMonth, setDisplayMonth] = useState<Date>(todayDate)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [activeDate, setActiveDate] = useState('')

  const { logs, fetchLogs } = useLogStore()
  const { data: dashboard, summary, fetchMonth, fetchSummary, loading } = useDashboardStore()

  const monthKey = format(displayMonth, 'yyyy-MM')
  const currentMonthKey = format(todayDate, 'yyyy-MM')

  useEffect(() => {
    const hasCache = useDashboardStore.getState().data !== null
    void fetchMonth(monthKey, hasCache).catch(() => {})
  }, [fetchMonth, monthKey])

  useEffect(() => {
    void fetchSummary(true).catch(() => {})
    void fetchLogs(true).catch(() => {})
  }, [fetchSummary, fetchLogs])

  const monthDays = useMemo(() => {
    const start = startOfMonth(displayMonth)
    const end = endOfMonth(displayMonth)
    return eachDayOfInterval({
      start: startOfWeek(start, { weekStartsOn: 1 }),
      end: endOfWeek(end, { weekStartsOn: 1 })
    })
  }, [displayMonth])

  const recordedSet = useMemo(
    () => new Set((dashboard?.days || []).filter(day => day.hasRecord).map(day => day.date)),
    [dashboard]
  )

  const logByDate = useMemo(() => new Map(logs.map(item => [item.date, item])), [logs])
  const currentStreak = useMemo(() => computeCurrentStreak(logs.map(item => item.date)), [logs])

  const openEditorForDay = (day: Date) => {
    if (isAfter(day, todayDate)) {
      toast.error(PAGE_TEXT.futureDateForbidden)
      return
    }
    setActiveDate(format(day, 'yyyy-MM-dd'))
    setDrawerOpen(true)
  }

  const refreshBoard = async () => {
    await Promise.all([
      fetchMonth(monthKey, true).catch(() => {}),
      fetchSummary(true).catch(() => {})
    ])
  }

  const recordedCount = dashboard?.recordedDays ?? 0
  const missingCount = dashboard?.missingDays ?? 0
  const rate = dashboard?.rate ?? 0

  return (
    <PageShell>
      <PageHeader
        eyebrow={PAGE_TEXT.dashboardEyebrow}
        title={PAGE_TEXT.dashboardTitle}
        description={PAGE_TEXT.dashboardDescription}
        meta={
          currentStreak > 0 ? (
            <Badge variant="default" className="gap-1">
              <Flame className="h-3 w-3" />
              {PAGE_TEXT.dashboardStreakLabel} {currentStreak} {PAGE_TEXT.dayUnit}
            </Badge>
          ) : undefined
        }
        action={
          <div className="flex items-center gap-1.5">
            {monthKey !== currentMonthKey ? (
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => setDisplayMonth(todayDate)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {PAGE_TEXT.dashboardCurrentMonth}
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              className="h-9 w-9 p-0"
              onClick={() => setDisplayMonth(addMonths(displayMonth, -1))}
              aria-label={PAGE_TEXT.previousMonth}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-[108px] px-2 text-center text-sm font-semibold text-gray-900 dark:text-gray-100">
              {formatMonthLabel(displayMonth)}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="h-9 w-9 p-0"
              onClick={() => setDisplayMonth(addMonths(displayMonth, 1))}
              disabled={monthKey >= currentMonthKey}
              aria-label={PAGE_TEXT.nextMonth}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        }
      />

      <section className="mb-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
          <div className="text-xs font-medium text-gray-400 dark:text-gray-500">{PAGE_TEXT.dashboardStatRecorded}</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-tight text-gray-950 dark:text-gray-50">
              {recordedCount}
            </span>
            <span className="text-xs text-gray-400">{PAGE_TEXT.dayUnit}</span>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
          <div className="text-xs font-medium text-gray-400 dark:text-gray-500">{PAGE_TEXT.dashboardStatMissing}</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tracking-tight text-gray-950 dark:text-gray-50">
              {missingCount}
            </span>
            <span className="text-xs text-gray-400">{PAGE_TEXT.dayUnit}</span>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
          <div className="flex items-center justify-between text-xs font-medium text-gray-400 dark:text-gray-500">
            <span>{PAGE_TEXT.dashboardStatRate}</span>
            <span className="font-semibold text-gray-900 dark:text-gray-100">{rate}%</span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
            <div
              className="h-full rounded-full bg-gray-900 transition-all duration-300 dark:bg-gray-100"
              style={{ width: `${Math.min(100, Math.max(0, rate))}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
          <div className="text-xs font-medium text-gray-400 dark:text-gray-500">{PAGE_TEXT.dashboardStatTotal}</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-gray-950 dark:text-gray-50">
              {summary?.recordCount ?? logs.length}
            </span>
            <span className="text-xs text-gray-400">{PAGE_TEXT.recordUnit}</span>
          </div>
          {summary ? (
            <div className="mt-1 text-[11px] text-gray-400 dark:text-gray-500">
              {summary.confirmedReports} {PAGE_TEXT.dashboardStatConfirmedSuffix}
            </div>
          ) : null}
        </div>
      </section>

      {loading ? (
        <Skeleton className="h-[560px] w-full" />
      ) : (
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-4 text-xs text-gray-400 dark:text-gray-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-gray-900 dark:bg-gray-100" />
                {PAGE_TEXT.dashboardLegendRecorded}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full border border-gray-300 dark:border-gray-600" />
                {PAGE_TEXT.dashboardLegendMissing}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full ring-2 ring-gray-900 dark:ring-gray-100" />
                {PAGE_TEXT.dashboardLegendToday}
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
            <div className="grid grid-cols-7 border-b border-gray-200/80 bg-gray-50/70 text-center text-xs font-medium text-gray-400 dark:border-gray-800 dark:bg-gray-950/60 dark:text-gray-500">
              {PAGE_TEXT.weekdaysShort.map(day => (
                <div key={day} className="py-2.5">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {monthDays.map((day, index) => {
                const dateStr = format(day, 'yyyy-MM-dd')
                const recorded = recordedSet.has(dateStr)
                const isToday = isSameDay(day, todayDate)
                const inMonth = isSameMonth(day, displayMonth)
                const isFuture = isAfter(day, todayDate)
                const dayLog = logByDate.get(dateStr)
                const excerpt = dayLog ? extractPlainExcerpt(dayLog.content, 36) : ''

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => openEditorForDay(day)}
                    disabled={isFuture}
                    className={cn(
                      'group relative flex min-h-[104px] flex-col justify-between border-b border-r border-gray-100 p-2.5 text-left',
                      'dark:border-gray-800/80 sm:min-h-[116px] sm:p-3 transition-colors duration-200',
                      index % 7 === 6 && 'border-r-0',
                      index >= monthDays.length - 7 && 'border-b-0',
                      !inMonth && 'bg-gray-50/50 text-gray-300 dark:bg-gray-950/60 dark:text-gray-700',
                      inMonth && !isFuture && recorded && 'bg-white hover:bg-gray-50 dark:bg-gray-900/40 dark:hover:bg-gray-800/60',
                      inMonth && !isFuture && !recorded && 'bg-white hover:bg-red-50/70 dark:bg-gray-950/20 dark:hover:bg-red-950/20',
                      isFuture && 'cursor-default bg-gray-50/30 text-gray-300 dark:bg-gray-950/50 dark:text-gray-600'
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={cn(
                          'inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium',
                          isToday && 'bg-gray-900 font-semibold text-white dark:bg-gray-100 dark:text-gray-950',
                          !isToday && inMonth && !isFuture && 'text-gray-800 dark:text-gray-200',
                          (!inMonth || isFuture) && 'text-gray-300 dark:text-gray-600'
                        )}
                      >
                        {day.getDate()}
                      </span>
                      {inMonth && !isFuture ? (
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            recorded
                              ? 'bg-gray-900 dark:bg-gray-100'
                              : 'border border-gray-300 group-hover:border-red-400 dark:border-gray-700'
                          )}
                        />
                      ) : null}
                    </div>

                    {inMonth && !isFuture ? (
                      <div className="mt-2 min-h-[28px]">
                        {recorded ? (
                          <p className="hidden line-clamp-2 text-[11px] leading-4 text-gray-500 dark:text-gray-400 sm:block">
                            {excerpt || PAGE_TEXT.recordedTag}
                          </p>
                        ) : (
                          <span className="text-[11px] text-gray-400 group-hover:font-medium group-hover:text-red-600 dark:text-gray-600 dark:group-hover:text-red-400">
                            <span className="group-hover:hidden">{PAGE_TEXT.pendingTag}</span>
                            <span className="hidden group-hover:inline">{PAGE_TEXT.missingFill}</span>
                          </span>
                        )}
                      </div>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      )}

      <RecordEditorDrawer
        open={drawerOpen}
        date={activeDate}
        onDateChange={nextDate => {
          setActiveDate(nextDate)
          const parsed = parseISO(nextDate)
          if (!isSameMonth(parsed, displayMonth)) {
            setDisplayMonth(parsed)
          }
        }}
        onClose={() => {
          setDrawerOpen(false)
          setActiveDate('')
        }}
        onSaved={refreshBoard}
        onDeleted={refreshBoard}
      />
    </PageShell>
  )
}

export default DashboardPage
