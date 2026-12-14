'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  eachDayOfInterval,
  endOfISOWeek,
  format,
  formatDistanceToNow,
  isAfter,
  parseISO,
  startOfISOWeek
} from 'date-fns'
import { zhCN } from 'date-fns/locale'
import ReactMarkdown from 'react-markdown'
import { toast } from 'react-hot-toast'
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  History,
  LayoutList,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Trash2
} from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { PageHeader } from '@/components/page-header'
import { Editor } from '@/components/editor'
import { SaveStatus } from '@/components/save-status'
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { useAutoSave } from '@/lib/use-auto-save'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { PAGE_TEXT, QUICK_WRITING_TEMPLATES } from '@/lib/constants'
import {
  cn,
  countContentChars,
  extractPlainExcerpt,
  formatDateLabel,
  formatShortDate,
  formatWeekLabel,
  getTodayDate,
  getTodayString
} from '@/lib/utils'
import { useLogStore } from '@/stores/use-log-store'
import { type Log } from '@/types'

const TodayPage = () => {
  const todayDate = useMemo(() => getTodayDate(), [])
  const today = useMemo(() => getTodayString(), [])
  const [activeDate, setActiveDate] = useState(today)
  const [activeLog, setActiveLog] = useState<Log | null>(null)
  const [content, setContent] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  const [prevExpanded, setPrevExpanded] = useState(false)
  const requestSeqRef = useRef(0)

  const { logs, saving, fetchLogs, fetchLogByDate, saveLog } = useLogStore()

  useEffect(() => {
    void fetchLogs(true).catch(() => {})
  }, [fetchLogs])

  const loadByDate = useCallback(async (dateStr: string) => {
    const seq = ++requestSeqRef.current
    setReady(false)
    setLoadFailed(false)
    setActiveLog(null)
    try {
      const loaded = await fetchLogByDate(dateStr)
      if (seq !== requestSeqRef.current) return
      setActiveLog(loaded)
      setContent(loaded.content)
      setReady(true)
    } catch {
      if (seq === requestSeqRef.current) {
        setLoadFailed(true)
      }
    }
  }, [fetchLogByDate])

  useEffect(() => {
    void loadByDate(activeDate)
  }, [activeDate, loadByDate])

  const { status, saveNow } = useAutoSave({
    value: content,
    savedValue: activeLog?.content ?? '',
    enabled: ready && !loadFailed,
    canSave: value => value.trim().length > 0,
    onSave: async nextContent => {
      await saveLog({ date: activeDate, content: nextContent }, true)
      const latest = useLogStore.getState().currentLog
      if (latest && latest.date === activeDate) {
        setActiveLog(latest)
      }
    }
  })

  const handleSave = useCallback(async () => {
    if (!ready || loadFailed) {
      toast.error(PAGE_TEXT.todayLoadRequired)
      return
    }
    if (!content.trim()) {
      toast.error(PAGE_TEXT.todayEmptyContent)
      return
    }
    try {
      const saved = await saveNow(true)
      if (saved) toast.success(PAGE_TEXT.todaySaveSuccess)
    } catch {
      toast.error(PAGE_TEXT.saveFail)
    }
  }, [content, loadFailed, ready, saveNow])

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void handleSave()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleSave])

  const handleSelectDate = async (nextDate: string) => {
    if (nextDate === activeDate) return
    if (isAfter(parseISO(nextDate), todayDate)) {
      toast.error(PAGE_TEXT.futureDateForbidden)
      return
    }
    if (ready && content.trim() && content !== (activeLog?.content ?? '')) {
      const ok = await saveNow()
      if (!ok) return
    }
    setPrevExpanded(false)
    setActiveDate(nextDate)
  }

  const handleInsertTemplate = (templateContent: string) => {
    const next = content.trim() ? `${content.trim()}\n\n${templateContent}` : templateContent
    setContent(next)
    toast.success(PAGE_TEXT.todayTemplateApplied)
  }

  const weekDays = useMemo(() => {
    const start = startOfISOWeek(todayDate)
    const end = endOfISOWeek(todayDate)
    return eachDayOfInterval({ start, end }).map((day, index) => {
      const dateStr = format(day, 'yyyy-MM-dd')
      return {
        date: dateStr,
        dayNum: format(day, 'd'),
        weekday: PAGE_TEXT.weekdaysShort[index],
        isFuture: isAfter(day, todayDate),
        isToday: dateStr === today
      }
    })
  }, [todayDate, today])

  const recordedDateSet = useMemo(() => new Set(logs.map(item => item.date)), [logs])
  const recordedThisWeek = useMemo(
    () => weekDays.filter(item => !item.isFuture && recordedDateSet.has(item.date)).length,
    [weekDays, recordedDateSet]
  )
  const elapsedThisWeek = useMemo(
    () => weekDays.filter(item => !item.isFuture).length,
    [weekDays]
  )

  const previousRecord = useMemo(() => {
    const earlier = logs
      .filter(item => item.date < activeDate && item.content.trim().length > 0)
      .sort((a, b) => (a.date < b.date ? 1 : -1))
    return earlier[0] ?? null
  }, [logs, activeDate])

  const lastUpdatedHint = useMemo(() => {
    if (!activeLog?.id || !activeLog.updatedAt) return ''
    return formatDistanceToNow(parseISO(activeLog.updatedAt), { locale: zhCN, addSuffix: true })
  }, [activeLog])

  const isEditingToday = activeDate === today
  const charCount = countContentChars(content)

  return (
    <PageShell focusMode={focusMode}>
      <div className={cn('mx-auto transition-all duration-200', focusMode ? 'max-w-[920px]' : 'max-w-[960px]')}>
        <PageHeader
          eyebrow={`${PAGE_TEXT.todayEyebrow} · ${formatWeekLabel(activeDate)}`}
          title={isEditingToday ? PAGE_TEXT.todayTitle : PAGE_TEXT.todayBackfillTitle}
          description={`${formatDateLabel(activeDate)} · ${PAGE_TEXT.todayDescription}`}
          meta={
            ready ? (
              <SaveStatus status={status} onRetry={() => { void saveNow() }} />
            ) : undefined
          }
          action={
            <div className="flex items-center gap-2">
              {!isEditingToday ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => { void handleSelectDate(today) }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {PAGE_TEXT.todayBackToToday}
                </Button>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setFocusMode(current => !current)}
              >
                {focusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {focusMode ? PAGE_TEXT.todayFocusExit : PAGE_TEXT.todayFocusEnter}
              </Button>
            </div>
          }
        />

        {!focusMode ? (
          <section className="mb-6 rounded-xl border border-gray-200/90 bg-white p-4 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                <span>{PAGE_TEXT.todayWeekProgressLabel}</span>
                <Badge variant="secondary">
                  {PAGE_TEXT.todayWeekSummary} {recordedThisWeek} / {elapsedThisWeek} {PAGE_TEXT.dayUnit}
                </Badge>
              </div>
              <Link
                href="/reports"
                className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-950 hover:scale-105 dark:text-gray-400 dark:hover:text-gray-100 transition-all duration-200"
              >
                <span>{PAGE_TEXT.todayGenerateAction}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {weekDays.map(day => {
                const selected = day.date === activeDate
                const hasRecord = recordedDateSet.has(day.date)
                return (
                  <button
                    key={day.date}
                    type="button"
                    disabled={day.isFuture}
                    onClick={() => { void handleSelectDate(day.date) }}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl border py-2.5 text-center',
                      'transition-all duration-200',
                      day.isFuture
                        ? 'cursor-not-allowed border-transparent bg-gray-50/70 text-gray-300 dark:bg-gray-950/60 dark:text-gray-600'
                        : selected
                          ? 'border-gray-900 bg-gray-900 text-white shadow-subtle dark:border-gray-100 dark:bg-gray-100 dark:text-gray-950'
                          : 'border-gray-200/80 bg-gray-50/60 text-gray-700 hover:border-gray-300 hover:bg-white hover:scale-105 dark:border-gray-800 dark:bg-gray-950/60 dark:text-gray-200 dark:hover:border-gray-700 dark:hover:bg-gray-900'
                    )}
                  >
                    <span className={cn('text-[11px]', selected ? 'opacity-80' : 'text-gray-400 dark:text-gray-500')}>
                      {day.weekday}
                    </span>
                    <span className="mt-1 text-sm font-semibold">{day.dayNum}</span>
                    <span
                      className={cn(
                        'mt-1.5 h-1.5 w-1.5 rounded-full',
                        hasRecord
                          ? selected
                            ? 'bg-white dark:bg-gray-950'
                            : 'bg-gray-900 dark:bg-gray-100'
                          : 'bg-transparent'
                      )}
                    />
                  </button>
                )
              })}
            </div>
          </section>
        ) : null}

        {!focusMode && previousRecord ? (
          <section className="mb-6 rounded-xl border border-gray-200/90 bg-white shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
            <button
              type="button"
              onClick={() => setPrevExpanded(prev => !prev)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-gray-50/80 dark:hover:bg-gray-900/80 transition-colors duration-150 rounded-xl"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <History className="h-4 w-4 shrink-0 text-gray-400" />
                <span className="shrink-0 text-xs font-semibold text-gray-700 dark:text-gray-200">
                  {PAGE_TEXT.todayPrevRecordTitle}
                </span>
                <Badge variant="outline" className="shrink-0">
                  {formatShortDate(previousRecord.date)}
                </Badge>
                {!prevExpanded ? (
                  <span className="hidden truncate text-xs text-gray-400 dark:text-gray-500 sm:inline">
                    {extractPlainExcerpt(previousRecord.content, 60)}
                  </span>
                ) : null}
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs text-gray-400">
                <span>{prevExpanded ? PAGE_TEXT.todayPrevRecordCollapse : PAGE_TEXT.todayPrevRecordExpand}</span>
                {prevExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </span>
            </button>
            {prevExpanded ? (
              <div className="border-t border-gray-100 px-5 py-4 dark:border-gray-800">
                <div className="mb-2 text-xs text-gray-400">{formatDateLabel(previousRecord.date)}</div>
                <div className="prose prose-sm prose-gray max-w-none text-gray-600 dark:prose-invert dark:text-gray-300">
                  <ReactMarkdown>{previousRecord.content}</ReactMarkdown>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {loadFailed ? (
          <div className="flex flex-col items-start gap-3 rounded-xl border border-gray-200 bg-white p-6 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
            <p className="text-sm text-gray-600 dark:text-gray-300">{PAGE_TEXT.todayLoadRequired}</p>
            <Button variant="outline" size="sm" onClick={() => { void loadByDate(activeDate) }}>
              {PAGE_TEXT.retryLoad}
            </Button>
          </div>
        ) : !ready ? (
          <div className="space-y-4 rounded-xl border border-gray-200/90 bg-white p-6 dark:border-gray-800 dark:bg-gray-900/60">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-[460px] w-full" />
          </div>
        ) : (
          <section className="rounded-xl border border-gray-200/90 bg-white px-5 py-4 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60 sm:px-7">
            {!content.trim() ? (
              <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-gray-100 pb-3.5 dark:border-gray-800/80">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-400 dark:text-gray-500">
                  <LayoutList className="h-3.5 w-3.5" />
                  {PAGE_TEXT.todayQuickTemplatesTitle}
                </span>
                {QUICK_WRITING_TEMPLATES.map(template => (
                  <Button
                    key={template.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 rounded-full px-3 text-xs"
                    onClick={() => handleInsertTemplate(template.content)}
                    title={template.description}
                  >
                    {template.label}
                  </Button>
                ))}
              </div>
            ) : null}

            <Editor
              value={content}
              onChange={setContent}
              quiet
              minHeight={focusMode ? 'min(56vh, 620px)' : 'min(52vh, 580px)'}
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4 text-xs text-gray-400 dark:border-gray-800 dark:text-gray-500">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  {charCount} {PAGE_TEXT.wordUnit}
                </span>
                {lastUpdatedHint && content.trim() ? (
                  <span>
                    {PAGE_TEXT.lastUpdatedRecent} {lastUpdatedHint}
                  </span>
                ) : null}
                <span className="hidden sm:inline">{PAGE_TEXT.todaySaveShortcut}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {activeLog?.id ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1.5 text-xs text-gray-400 hover:text-red-600 dark:text-gray-500 dark:hover:text-red-400"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {PAGE_TEXT.deleteAction}
                  </Button>
                ) : null}
                <Button
                  variant="default"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={() => { void handleSave() }}
                  disabled={saving || status === 'saving' || !content.trim()}
                >
                  <Save className="h-3.5 w-3.5" />
                  {PAGE_TEXT.save}
                </Button>
              </div>
            </div>
          </section>
        )}
      </div>

      <ConfirmDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={async () => {
          await saveLog({ date: activeDate, content: '' })
          setActiveLog(null)
          setContent('')
        }}
      />
    </PageShell>
  )
}

export default TodayPage
