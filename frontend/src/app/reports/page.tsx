'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  eachDayOfInterval,
  endOfISOWeek,
  endOfMonth,
  endOfYear,
  format,
  parseISO,
  startOfISOWeek,
  startOfMonth,
  startOfYear,
  subMonths,
  subWeeks
} from 'date-fns'
import { toast } from 'react-hot-toast'
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  FileDown,
  FileText,
  Loader2,
  PencilLine,
  Plus,
  RefreshCw,
  Save,
  Square,
  X
} from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Editor } from '@/components/editor'
import { SaveStatus } from '@/components/save-status'
import { useAutoSave } from '@/lib/use-auto-save'
import {
  DIALOG_TEXT,
  PAGE_TEXT,
  REPORT_FILTER_OPTIONS,
  REPORT_OPTIONS,
  REPORT_REFINE_PRESETS
} from '@/lib/constants'
import { cn, formatDateTime, formatRangeLabel, getTodayDate, getTodayString } from '@/lib/utils'
import { downloadMarkdown } from '@/lib/download-markdown'
import { useReportStore } from '@/stores/use-report-store'
import { useLogStore } from '@/stores/use-log-store'
import {
  type GenerateReportPayload,
  type Report,
  type ReportFilter,
  type ReportPeriod,
  type ReportTemplate
} from '@/types'

const buildRange = (period: ReportPeriod, base?: string) => {
  const baseDate = base ? parseISO(base) : getTodayDate()
  if (period === 'week') {
    return {
      startDate: format(startOfISOWeek(baseDate), 'yyyy-MM-dd'),
      endDate: format(endOfISOWeek(baseDate), 'yyyy-MM-dd')
    }
  }
  if (period === 'month') {
    return {
      startDate: format(startOfMonth(baseDate), 'yyyy-MM-dd'),
      endDate: format(endOfMonth(baseDate), 'yyyy-MM-dd')
    }
  }
  return {
    startDate: format(startOfYear(baseDate), 'yyyy-MM-dd'),
    endDate: format(endOfYear(baseDate), 'yyyy-MM-dd')
  }
}

const isReportPendingStatus = (status: Report['status']) =>
  status === 'queued' || status === 'processing' || status === 'refine_queued'

const periodLabel: Record<ReportPeriod, string> = {
  week: PAGE_TEXT.reportWeekLabel,
  month: PAGE_TEXT.reportMonthLabel,
  year: PAGE_TEXT.reportYearLabel
}

const reportStateMeta = (item: Report) => {
  if (item.status === 'failed') {
    return { label: PAGE_TEXT.reportFailed, variant: 'danger' as const }
  }
  if (isReportPendingStatus(item.status)) {
    return { label: PAGE_TEXT.reportProcessing, variant: 'secondary' as const }
  }
  if (item.confirmed) {
    return { label: PAGE_TEXT.confirmed, variant: 'default' as const }
  }
  return { label: PAGE_TEXT.unconfirmed, variant: 'outline' as const }
}

type ExportDialogProps = {
  open: boolean
  onClose: () => void
  reports: Report[]
}

const ExportDialog = ({ open, onClose, reports }: ExportDialogProps) => {
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set())
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    if (!open) setCheckedIds(new Set())
  }, [open])

  const exportableReports = useMemo(
    () => reports.filter(item => item.status === 'ready'),
    [reports]
  )

  const allSelected = exportableReports.length > 0 && checkedIds.size === exportableReports.length

  const toggle = (id: string) => {
    setCheckedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    if (allSelected) {
      setCheckedIds(new Set())
    } else {
      setCheckedIds(new Set(exportableReports.map(item => item.id)))
    }
  }

  const handleExport = async () => {
    const selected = exportableReports.filter(item => checkedIds.has(item.id))
    if (selected.length === 0) {
      toast.error(PAGE_TEXT.reportBatchSelectMin)
      return
    }
    setExporting(true)
    try {
      const { downloadBatchReportPdf } = await import('@/lib/pdf')
      await downloadBatchReportPdf(
        selected.map(item => ({
          title: item.title,
          content: item.content,
          dateRange: formatRangeLabel(item.startDate, item.endDate)
        }))
      )
      toast.success(PAGE_TEXT.exportSuccess)
      onClose()
    } catch {
      toast.error(PAGE_TEXT.exportFail)
    } finally {
      setExporting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={openValue => { if (!openValue) onClose() }}>
      <DialogContent className="max-w-[620px]">
        <DialogHeader>
          <div className="flex items-center justify-between gap-3 pr-2">
            <DialogTitle>{PAGE_TEXT.reportBatchDialogTitle}</DialogTitle>
            {exportableReports.length > 0 ? (
              <Button variant="ghost" size="sm" onClick={toggleAll} className="text-xs">
                {allSelected ? PAGE_TEXT.exportDeselectAll : PAGE_TEXT.exportSelectAll}
              </Button>
            ) : null}
          </div>
        </DialogHeader>

        <div className="mt-3 max-h-[55vh] overflow-y-auto rounded-xl border border-gray-200/80 dark:border-gray-800">
          {exportableReports.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-400">{PAGE_TEXT.noReport}</div>
          ) : exportableReports.map(item => {
            const checked = checkedIds.has(item.id)
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggle(item.id)}
                className="flex w-full items-center gap-3 border-b border-gray-100 px-3.5 py-3 text-left last:border-b-0 hover:bg-gray-50 dark:border-gray-800/80 dark:hover:bg-gray-900/60 transition-colors duration-150"
              >
                {checked ? (
                  <CheckSquare className="h-4 w-4 shrink-0 text-gray-900 dark:text-gray-100" />
                ) : (
                  <Square className="h-4 w-4 shrink-0 text-gray-400" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">{item.title}</div>
                  <div className="mt-0.5 text-xs text-gray-400">{formatRangeLabel(item.startDate, item.endDate)}</div>
                </div>
                <Badge variant={item.confirmed ? 'default' : 'outline'} className="shrink-0">
                  {item.confirmed ? PAGE_TEXT.confirmed : PAGE_TEXT.unconfirmed}
                </Badge>
              </button>
            )
          })}
        </div>

        <div className="flex items-center justify-between pt-3">
          <div className="text-xs text-gray-400">
            {PAGE_TEXT.reportBatchSelectedPrefix} {checkedIds.size} {PAGE_TEXT.itemUnit}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              {PAGE_TEXT.exportCancel}
            </Button>
            <Button size="sm" onClick={() => { void handleExport() }} disabled={checkedIds.size === 0 || exporting}>
              {exporting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              {PAGE_TEXT.exportSelected}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

const ReportsPage = () => {
  const {
    reports,
    fetchReports,
    loading,
    generateReport,
    generating,
    refineReport,
    refining,
    confirmReport,
    saveDraft
  } = useReportStore()
  const { logs, fetchLogs } = useLogStore()

  const today = useMemo(() => getTodayString(), [])
  const todayDate = useMemo(() => getTodayDate(), [])

  const [selectedReport, setSelectedReport] = useState<Report | null>(null)
  const [editorContent, setEditorContent] = useState('')
  const [listPeriod, setListPeriod] = useState<ReportPeriod>('week')
  const [reportFilter, setReportFilter] = useState<ReportFilter>('all')
  const [createOpen, setCreateOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [regeneratePayload, setRegeneratePayload] = useState<GenerateReportPayload | null>(null)
  const [feedback, setFeedback] = useState('')
  const [showRefine, setShowRefine] = useState(false)
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const deepLinkedRef = useRef(false)

  const [rangeAnchor, setRangeAnchor] = useState(today)
  const [form, setForm] = useState<GenerateReportPayload>({
    period: 'week',
    template: 'formal',
    ...buildRange('week', today)
  })

  useEffect(() => {
    const hasReports = useReportStore.getState().reports.length > 0
    void fetchReports(hasReports).catch(() => {})
    void fetchLogs(true).catch(() => {})
  }, [fetchReports, fetchLogs])

  useEffect(() => {
    if (!reports.length) return
    if (!deepLinkedRef.current) {
      const idParam = new URLSearchParams(window.location.search).get('id')
      if (idParam) {
        const matched = reports.find(item => item.id === idParam)
        if (matched) {
          deepLinkedRef.current = true
          setSelectedReport(matched)
          setEditorContent(matched.content)
          setListPeriod(matched.period)
          return
        }
      }
      deepLinkedRef.current = true
    }
    if (!selectedReport) {
      const first = reports[0]
      setSelectedReport(first)
      setEditorContent(first.content)
      setListPeriod(first.period)
    }
  }, [reports, selectedReport])

  useEffect(() => () => {
    if (copyTimer.current) clearTimeout(copyTimer.current)
  }, [])

  const reportAutoSave = useAutoSave({
    value: editorContent,
    savedValue: selectedReport?.content ?? '',
    enabled: Boolean(selectedReport && selectedReport.status === 'ready' && !generating && !refining),
    canSave: value => value.trim().length > 0,
    onSave: async nextContent => {
      if (!selectedReport) return
      const reportId = selectedReport.id
      const updated = await saveDraft(reportId, nextContent, true)
      setSelectedReport(current => (current?.id === reportId ? updated : current))
    }
  })

  const flushSelectedDraft = async () => {
    if (!selectedReport || selectedReport.status !== 'ready') return true
    if (await reportAutoSave.saveNow()) return true
    toast.error(PAGE_TEXT.reportUnsavedBlocked)
    return false
  }

  const sortedReports = useMemo(
    () => [...reports].sort((a, b) => (a.endDate < b.endDate ? 1 : -1)),
    [reports]
  )

  const visibleReports = useMemo(
    () =>
      sortedReports.filter(item => {
        if (item.period !== listPeriod) return false
        if (reportFilter === 'pending') return item.status === 'ready' && !item.confirmed
        if (reportFilter === 'confirmed') return item.confirmed
        if (reportFilter === 'generating') return isReportPendingStatus(item.status)
        if (reportFilter === 'failed') return item.status === 'failed'
        return true
      }),
    [sortedReports, listPeriod, reportFilter]
  )

  const materialLogs = useMemo(
    () => logs.filter(item => item.date >= form.startDate && item.date <= form.endDate),
    [logs, form.startDate, form.endDate]
  )

  const missingDates = useMemo(() => {
    if (form.period === 'year') return []
    const recorded = new Set(materialLogs.map(item => item.date))
    return eachDayOfInterval({ start: parseISO(form.startDate), end: parseISO(form.endDate) })
      .map(day => format(day, 'yyyy-MM-dd'))
      .filter(date => date <= today && !recorded.has(date))
  }, [form.period, form.startDate, form.endDate, materialLogs, today])

  const materialTotal = materialLogs.length + missingDates.length
  const materialRate = materialTotal > 0 ? Math.round((materialLogs.length / materialTotal) * 100) : 100

  const yearSources = useMemo(
    () =>
      reports.filter(
        item =>
          item.confirmed &&
          item.period !== 'year' &&
          item.startDate >= form.startDate &&
          item.endDate <= form.endDate
      ),
    [reports, form.startDate, form.endDate]
  )

  const matchReport = useMemo(
    () =>
      reports.find(
        item =>
          item.period === form.period &&
          item.startDate === form.startDate &&
          item.endDate === form.endDate
      ) ?? null,
    [reports, form]
  )

  const onSelectReport = async (report: Report) => {
    if (selectedReport?.id !== report.id && !(await flushSelectedDraft())) return
    setSelectedReport(report)
    setEditorContent(report.content)
    setListPeriod(report.period)
    setShowRefine(false)
    setFeedback('')
  }

  const onChangePeriod = (period: ReportPeriod) => {
    setForm(prev => ({ ...prev, period, ...buildRange(period, rangeAnchor) }))
  }

  const handlePickDate = (value: string) => {
    if (!value || form.period === 'year') return
    if (value > today) {
      toast.error(PAGE_TEXT.reportFutureDateForbidden)
      return
    }
    setRangeAnchor(value)
    setForm(prev => ({ ...prev, ...buildRange(prev.period, value) }))
  }

  const performGenerate = async (payload: GenerateReportPayload) => {
    if (!(await flushSelectedDraft())) return
    try {
      const created = await generateReport(payload)
      setSelectedReport(created)
      setEditorContent(created.content)
      setListPeriod(created.period)
      setCreateOpen(false)
      setRegeneratePayload(null)
    } catch {
      // 错误提示由报告状态层统一负责
    }
  }

  const handleGenerateFromCreate = () => {
    if (matchReport) {
      setRegeneratePayload(form)
      return
    }
    void performGenerate(form)
  }

  const handleRegenerateSelected = () => {
    if (!selectedReport) return
    setRegeneratePayload({
      period: selectedReport.period,
      startDate: selectedReport.startDate,
      endDate: selectedReport.endDate,
      template: selectedReport.template || 'formal'
    })
  }

  const handleSaveReport = async () => {
    if (!selectedReport || selectedReport.status !== 'ready') return
    try {
      const saved = await reportAutoSave.saveNow(true)
      if (saved) toast.success(PAGE_TEXT.reportSaveSuccess)
      else toast.error(PAGE_TEXT.saveFail)
    } catch {
      toast.error(PAGE_TEXT.saveFail)
    }
  }

  const handleConfirm = async () => {
    if (!selectedReport || !(await flushSelectedDraft())) return
    try {
      const updated = await confirmReport({ id: selectedReport.id })
      setSelectedReport(updated)
    } catch {
      // 错误提示由报告状态层统一负责
    }
  }

  const handleRefine = async () => {
    const trimmed = feedback.trim()
    if (!selectedReport || trimmed.length < 2) return
    if (!(await reportAutoSave.saveNow())) return
    try {
      const updated = await refineReport(selectedReport.id, trimmed)
      setSelectedReport(updated)
      setEditorContent(updated.content)
      setFeedback('')
      setShowRefine(false)
    } catch {
      // 错误提示由报告状态层统一负责
    }
  }

  const handleCopy = async () => {
    if (!editorContent) return
    try {
      await navigator.clipboard.writeText(editorContent)
      setCopied(true)
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 1500)
      toast.success(PAGE_TEXT.copySuccess)
    } catch {
      toast.error(PAGE_TEXT.copyFail)
    }
  }

  const handleExportPdf = async () => {
    if (!selectedReport || !(await flushSelectedDraft())) return
    try {
      const { downloadReportPdf } = await import('@/lib/pdf')
      await downloadReportPdf(
        selectedReport.title,
        editorContent,
        formatRangeLabel(selectedReport.startDate, selectedReport.endDate)
      )
      toast.success(PAGE_TEXT.exportSuccess)
    } catch {
      toast.error(PAGE_TEXT.exportFail)
    }
  }

  const handleExportMarkdown = async () => {
    if (!selectedReport || !(await flushSelectedDraft())) return
    downloadMarkdown(`${selectedReport.title}.md`, editorContent)
    toast.success(PAGE_TEXT.exportSuccess)
  }

  const selectedPending = selectedReport ? isReportPendingStatus(selectedReport.status) : false
  const selectedRefining = selectedReport?.status === 'refine_queued' || refining

  return (
    <PageShell>
      <PageHeader
        eyebrow={PAGE_TEXT.reportsEyebrow}
        title={PAGE_TEXT.reportsTitle}
        description={PAGE_TEXT.reportsDescription}
        action={
          <div className="flex items-center gap-2">
            {sortedReports.length > 0 ? (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setExportOpen(true)}>
                <FileDown className="h-4 w-4" />
                {PAGE_TEXT.reportBatchExportAction}
              </Button>
            ) : null}
            <Button size="sm" className="gap-1.5" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              {PAGE_TEXT.reportCreateAction}
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-[312px_minmax(0,1fr)]">
          <Skeleton className="h-[620px] w-full" />
          <Skeleton className="h-[620px] w-full" />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[312px_minmax(0,1fr)]">
          <aside className="min-w-0">
            <div className="rounded-xl border border-gray-200/90 bg-white p-3.5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
              <div className="mb-3 grid grid-cols-3 rounded-lg bg-gray-100 p-1 dark:bg-gray-950">
                {(['week', 'month', 'year'] as ReportPeriod[]).map(period => (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setListPeriod(period)}
                    className={cn(
                      'rounded-md px-2 py-1.5 text-xs font-medium transition-all duration-200',
                      listPeriod === period
                        ? 'bg-white text-gray-950 shadow-subtle dark:bg-gray-800 dark:text-gray-50'
                        : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
                    )}
                  >
                    {periodLabel[period]}
                  </button>
                ))}
              </div>

              <Select value={reportFilter} onValueChange={value => setReportFilter(value as ReportFilter)}>
                <SelectTrigger className="mb-3 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPORT_FILTER_OPTIONS.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="max-h-[calc(100vh-300px)] space-y-1.5 overflow-y-auto pr-0.5">
                {visibleReports.length === 0 ? (
                  <div className="py-12 text-center text-xs text-gray-400 dark:text-gray-500">
                    {PAGE_TEXT.noReport}
                  </div>
                ) : visibleReports.map(item => {
                  const meta = reportStateMeta(item)
                  const active = selectedReport?.id === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => { void onSelectReport(item) }}
                      className={cn(
                        'block w-full rounded-xl border px-3.5 py-3 text-left transition-all duration-200',
                        active
                          ? 'border-gray-900 bg-gray-900 text-white shadow-subtle dark:border-gray-100 dark:bg-gray-100 dark:text-gray-950'
                          : 'border-transparent bg-transparent hover:border-gray-200 hover:bg-gray-50 dark:hover:border-gray-800 dark:hover:bg-gray-900'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="truncate text-sm font-medium">{item.title}</div>
                      </div>
                      <div className={cn('mt-1 text-xs', active ? 'opacity-75' : 'text-gray-400 dark:text-gray-500')}>
                        {formatRangeLabel(item.startDate, item.endDate)}
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium',
                            active
                              ? 'bg-white/15 text-white dark:bg-gray-900/15 dark:text-gray-950'
                              : meta.variant === 'danger'
                                ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
                                : meta.variant === 'default'
                                  ? 'bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-950'
                                  : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                          )}
                        >
                          {meta.label}
                        </span>
                        <span className={cn('text-[11px]', active ? 'opacity-65' : 'text-gray-400 dark:text-gray-500')}>
                          {formatDateTime(item.updatedAt || item.createdAt)}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </aside>

          <section className="min-w-0">
            {!selectedReport ? (
              <div className="flex min-h-[540px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-gray-200 bg-white px-6 text-center text-sm text-gray-400 dark:border-gray-800 dark:bg-gray-900/40 dark:text-gray-500">
                <FileText className="h-7 w-7 text-gray-300 dark:text-gray-700" />
                <span>{PAGE_TEXT.selectReportHint}</span>
              </div>
            ) : (
              <div className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60 sm:p-7">
                <div className="mb-5 flex flex-col gap-4 border-b border-gray-100 pb-5 dark:border-gray-800">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-xl font-semibold tracking-tight text-gray-950 dark:text-gray-50">
                          {selectedReport.title}
                        </h2>
                        <Badge variant={reportStateMeta(selectedReport).variant}>
                          {reportStateMeta(selectedReport).label}
                        </Badge>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-gray-400 dark:text-gray-500">
                        <span>{formatRangeLabel(selectedReport.startDate, selectedReport.endDate)}</span>
                        <span>
                          {PAGE_TEXT.lastUpdatedRecent} {formatDateTime(selectedReport.updatedAt || selectedReport.createdAt)}
                        </span>
                        {selectedReport.status === 'ready' ? (
                          <SaveStatus status={reportAutoSave.status} onRetry={() => { void reportAutoSave.saveNow() }} />
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={handleRegenerateSelected}
                        disabled={generating || refining}
                      >
                        <RefreshCw className={cn('h-3.5 w-3.5', generating && 'animate-spin')} />
                        {PAGE_TEXT.generateAgain}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => { void handleSaveReport() }}
                        disabled={
                          selectedReport.status !== 'ready' ||
                          reportAutoSave.status === 'saving' ||
                          !editorContent.trim()
                        }
                      >
                        <Save className="h-3.5 w-3.5" />
                        {PAGE_TEXT.reportSave}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => { void handleConfirm() }}
                        disabled={selectedReport.confirmed || selectedReport.status !== 'ready'}
                      >
                        {selectedReport.confirmed ? PAGE_TEXT.confirmed : PAGE_TEXT.confirmReport}
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1.5 text-xs"
                      onClick={() => { void handleCopy() }}
                      disabled={!editorContent.trim()}
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {PAGE_TEXT.copyReport}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1.5 text-xs"
                      onClick={() => { void handleExportPdf() }}
                      disabled={selectedReport.status !== 'ready' || !editorContent.trim()}
                    >
                      <Download className="h-3.5 w-3.5" />
                      {PAGE_TEXT.exportPdfShort}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1.5 text-xs"
                      onClick={() => { void handleExportMarkdown() }}
                      disabled={selectedReport.status !== 'ready' || !editorContent.trim()}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {PAGE_TEXT.exportMarkdownShort}
                    </Button>
                  </div>
                </div>

                {selectedReport.status === 'failed' ? (
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                    <span>{selectedReport.failedReason || PAGE_TEXT.reportFailed}</span>
                    <Button variant="outline" size="sm" onClick={handleRegenerateSelected} disabled={generating}>
                      {PAGE_TEXT.generateAgain}
                    </Button>
                  </div>
                ) : null}

                {selectedReport.abstract && selectedReport.status === 'ready' ? (
                  <div className="mb-5 rounded-xl border border-gray-200/80 bg-gray-50/80 p-4 dark:border-gray-800 dark:bg-gray-950/60">
                    <div className="mb-1.5 text-xs font-semibold text-gray-500 dark:text-gray-400">
                      {PAGE_TEXT.reportAbstractLabel}
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-gray-700 dark:text-gray-300">
                      {selectedReport.abstract}
                    </p>
                  </div>
                ) : null}

                {selectedPending || generating || refining ? (
                  <div className="flex min-h-[380px] flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50/50 px-6 py-12 text-center dark:border-gray-800 dark:bg-gray-950/40">
                    <Loader2 className="h-7 w-7 animate-spin text-gray-900 dark:text-gray-100" />
                    <div className="mt-4 text-sm font-semibold text-gray-900 dark:text-gray-100">
                      {selectedRefining ? PAGE_TEXT.reportRefiningTitle : PAGE_TEXT.reportGeneratingTitle}
                    </div>
                    <p className="mt-1.5 max-w-md text-xs leading-6 text-gray-500 dark:text-gray-400">
                      {selectedRefining ? PAGE_TEXT.reportRefiningHint : PAGE_TEXT.reportGeneratingHint}
                    </p>
                  </div>
                ) : (
                  <Editor
                    value={editorContent}
                    onChange={setEditorContent}
                    quiet
                    minHeight="min(52vh, 660px)"
                  />
                )}

                {selectedReport.status === 'ready' && !generating ? (
                  <div className="mt-6 border-t border-gray-100 pt-5 dark:border-gray-800">
                    {!showRefine ? (
                      <Button variant="outline" size="sm" className="gap-2" onClick={() => setShowRefine(true)}>
                        <PencilLine className="h-4 w-4" />
                        {PAGE_TEXT.refineToggle}
                      </Button>
                    ) : (
                      <div className="rounded-xl border border-gray-200/90 bg-gray-50/60 p-4 dark:border-gray-800 dark:bg-gray-950/60">
                        <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
                          <PencilLine className="h-4 w-4 text-gray-500" />
                          {PAGE_TEXT.refinePanelTitle}
                        </div>

                        <div className="mb-3 flex flex-wrap items-center gap-1.5">
                          <span className="mr-1 text-xs text-gray-400">{PAGE_TEXT.refinePresetsLabel}</span>
                          {REPORT_REFINE_PRESETS.map(preset => (
                            <Button
                              key={preset.label}
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 rounded-full px-3 text-xs"
                              onClick={() => setFeedback(preset.prompt)}
                              disabled={refining || generating}
                            >
                              {preset.label}
                            </Button>
                          ))}
                        </div>

                        <Textarea
                          rows={3}
                          placeholder={PAGE_TEXT.refinePlaceholder}
                          value={feedback}
                          onChange={event => setFeedback(event.target.value)}
                          disabled={refining || generating}
                        />
                        <div className="mt-3 flex items-center gap-2">
                          <Button
                            size="sm"
                            onClick={() => { void handleRefine() }}
                            disabled={feedback.trim().length < 2 || refining || generating}
                          >
                            {refining ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                            {refining ? PAGE_TEXT.refining : PAGE_TEXT.refineReport}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setShowRefine(false)
                              setFeedback('')
                            }}
                          >
                            {PAGE_TEXT.cancel}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </section>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-[640px]">
          <DialogHeader>
            <div className="flex items-center justify-between gap-3">
              <DialogTitle>{PAGE_TEXT.reportCreateAction}</DialogTitle>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 text-gray-400"
                onClick={() => setCreateOpen(false)}
                aria-label={DIALOG_TEXT.close}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          <div className="mt-4 space-y-5">
            <div>
              <div className="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                {PAGE_TEXT.reportTypeLabel}
              </div>
              <div className="grid grid-cols-3 rounded-xl bg-gray-100 p-1 dark:bg-gray-900">
                {(['week', 'month', 'year'] as ReportPeriod[]).map(period => (
                  <button
                    key={period}
                    type="button"
                    onClick={() => onChangePeriod(period)}
                    className={cn(
                      'rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200',
                      form.period === period
                        ? 'bg-white text-gray-950 shadow-subtle dark:bg-gray-800 dark:text-gray-50'
                        : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
                    )}
                  >
                    {periodLabel[period]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                  {PAGE_TEXT.templateLabel}
                </div>
                <Select
                  value={form.template}
                  onValueChange={value => setForm(prev => ({ ...prev, template: value as ReportTemplate }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REPORT_OPTIONS.template.map(item => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                  {PAGE_TEXT.timeRangeLabel}
                </div>
                {form.period === 'year' ? (
                  <div className="flex h-10 items-center rounded-lg border border-gray-200 bg-gray-50 px-3.5 text-sm text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300">
                    {formatRangeLabel(form.startDate, form.endDate)}
                  </div>
                ) : (
                  <Input
                    type="date"
                    max={today}
                    value={rangeAnchor}
                    onChange={event => handlePickDate(event.target.value)}
                  />
                )}
              </div>
            </div>

            {form.period !== 'year' ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-gray-400">{PAGE_TEXT.reportQuickRangeLabel}</span>
                {form.period === 'week' ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 rounded-full px-3 text-xs"
                      onClick={() => handlePickDate(today)}
                    >
                      {PAGE_TEXT.reportRangeThisWeek}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 rounded-full px-3 text-xs"
                      onClick={() => handlePickDate(format(subWeeks(todayDate, 1), 'yyyy-MM-dd'))}
                    >
                      {PAGE_TEXT.reportRangeLastWeek}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 rounded-full px-3 text-xs"
                      onClick={() => handlePickDate(today)}
                    >
                      {PAGE_TEXT.reportRangeThisMonth}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 rounded-full px-3 text-xs"
                      onClick={() => handlePickDate(format(subMonths(todayDate, 1), 'yyyy-MM-dd'))}
                    >
                      {PAGE_TEXT.reportRangeLastMonth}
                    </Button>
                  </>
                )}
              </div>
            ) : null}

            <div className="rounded-xl border border-gray-200/90 bg-gray-50/80 p-4 dark:border-gray-800 dark:bg-gray-900/60">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {PAGE_TEXT.reportMaterialTitle}
                </span>
                {form.period !== 'year' ? (
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{materialRate}%</span>
                ) : null}
              </div>

              {form.period !== 'year' ? (
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
                  <div
                    className="h-full rounded-full bg-gray-900 transition-all duration-300 dark:bg-gray-100"
                    style={{ width: `${materialRate}%` }}
                  />
                </div>
              ) : null}

              <div className="mt-2.5 text-xs text-gray-500 dark:text-gray-400">
                {form.period === 'year'
                  ? `${PAGE_TEXT.reportMaterialYearPrefix} ${yearSources.length} ${PAGE_TEXT.reportMaterialUnit}`
                  : missingDates.length === 0
                    ? `${PAGE_TEXT.reportMaterialReady}（${materialLogs.length} ${PAGE_TEXT.dayUnit}）`
                    : `${PAGE_TEXT.reportMaterialRecordedPrefix} ${materialLogs.length} ${PAGE_TEXT.dayUnit}，${PAGE_TEXT.reportMaterialMissingPrefix} ${missingDates.length} ${PAGE_TEXT.dayUnit}`}
              </div>

              {missingDates.length > 0 ? (
                <div className="mt-3 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {missingDates.map(date => (
                    <Link
                      key={date}
                      href={`/history?date=${date}`}
                      className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs text-gray-600 hover:border-gray-300 hover:bg-gray-50 hover:scale-105 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300 dark:hover:bg-gray-900 transition-all duration-200"
                    >
                      {date} · {PAGE_TEXT.reportMaterialFillAction}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <div className="text-xs text-gray-400">{formatRangeLabel(form.startDate, form.endDate)}</div>
              <Button onClick={handleGenerateFromCreate} disabled={generating}>
                {generating ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
                {generating ? PAGE_TEXT.generating : matchReport ? PAGE_TEXT.generateAgain : PAGE_TEXT.generateNow}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(regeneratePayload)}
        onOpenChange={openValue => {
          if (!openValue) setRegeneratePayload(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{PAGE_TEXT.generateAgain}</DialogTitle>
          </DialogHeader>
          <div className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">
            {PAGE_TEXT.regenerateWarning}
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" size="sm" onClick={() => setRegeneratePayload(null)}>
              {DIALOG_TEXT.close}
            </Button>
            <Button
              size="sm"
              disabled={generating}
              onClick={() => {
                if (regeneratePayload) void performGenerate(regeneratePayload)
              }}
            >
              {generating ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              {PAGE_TEXT.regenerateConfirm}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} reports={sortedReports} />
    </PageShell>
  )
}

export default ReportsPage
