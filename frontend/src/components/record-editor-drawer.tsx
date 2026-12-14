'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { addDays, format, isAfter, parseISO, subDays } from 'date-fns'
import { ChevronLeft, ChevronRight, Save, Trash2, X } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Editor } from '@/components/editor'
import { SaveStatus } from '@/components/save-status'
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { useAutoSave } from '@/lib/use-auto-save'
import { DIALOG_TEXT, PAGE_TEXT } from '@/lib/constants'
import { extractErrorMessage } from '@/lib/api'
import { countContentChars, formatDateLabel, getTodayDate } from '@/lib/utils'
import { useLogStore } from '@/stores/use-log-store'
import { type Log } from '@/types'

type RecordEditorDrawerProps = {
  open: boolean
  date: string
  onDateChange: (nextDate: string) => void
  onClose: () => void
  onSaved?: (date: string) => Promise<void> | void
  onDeleted?: (date: string) => Promise<void> | void
}

export const RecordEditorDrawer = ({
  open,
  date,
  onDateChange,
  onClose,
  onSaved,
  onDeleted
}: RecordEditorDrawerProps) => {
  const { fetchLogByDate, saveLog, saving } = useLogStore()
  const [loadedLog, setLoadedLog] = useState<Log | null>(null)
  const [draft, setDraft] = useState('')
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const requestSeqRef = useRef(0)

  const loadRecord = useCallback(async (targetDate: string) => {
    const seq = ++requestSeqRef.current
    setReady(false)
    setLoadError('')
    setLoadedLog(null)
    setDraft('')
    try {
      const record = await fetchLogByDate(targetDate)
      if (seq !== requestSeqRef.current) return
      setLoadedLog(record)
      setDraft(record.content)
      setReady(true)
    } catch (error) {
      if (seq === requestSeqRef.current) {
        setLoadError(extractErrorMessage(error, PAGE_TEXT.historyLoadRequired))
      }
    }
  }, [fetchLogByDate])

  useEffect(() => {
    if (!open || !date) {
      requestSeqRef.current += 1
      setReady(false)
      setLoadError('')
      setLoadedLog(null)
      setDraft('')
      return
    }
    void loadRecord(date)
  }, [open, date, loadRecord])

  const { status, saveNow } = useAutoSave({
    value: draft,
    savedValue: loadedLog?.content ?? '',
    enabled: open && ready && Boolean(date),
    canSave: value => value.trim().length > 0,
    onSave: async nextContent => {
      await saveLog({ date, content: nextContent }, true)
      const latest = useLogStore.getState().currentLog
      if (latest && latest.date === date) {
        setLoadedLog(latest)
      }
      if (onSaved) await onSaved(date)
    }
  })

  const flushBeforeLeave = async (): Promise<boolean> => {
    if (!ready) return true
    if (!draft.trim()) return true
    const ok = await saveNow()
    return ok
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) return
    void (async () => {
      if (!(await flushBeforeLeave())) return
      requestSeqRef.current += 1
      onClose()
    })()
  }

  const handleStepDay = async (offset: -1 | 1) => {
    if (!date) return
    const parsed = parseISO(date)
    const target = offset === -1 ? subDays(parsed, 1) : addDays(parsed, 1)
    if (isAfter(target, getTodayDate())) {
      toast.error(PAGE_TEXT.futureDateForbidden)
      return
    }
    if (!(await flushBeforeLeave())) return
    onDateChange(format(target, 'yyyy-MM-dd'))
  }

  const handleManualSave = async () => {
    if (!ready || !draft.trim()) {
      toast.error(PAGE_TEXT.todayEmptyContent)
      return
    }
    const ok = await saveNow(true)
    if (ok) toast.success(PAGE_TEXT.saveSuccess)
  }

  const canGoNext = date ? !isAfter(addDays(parseISO(date), 1), getTodayDate()) : false
  const chars = countContentChars(draft)

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          className={[
            '!left-auto !right-0 !top-0 !h-screen !max-h-screen !w-full !max-w-[740px]',
            '!translate-x-0 !translate-y-0 !rounded-none !border-y-0 !border-r-0 !p-0'
          ].join(' ')}
        >
          <div className="flex h-full flex-col">
            <div className="flex items-start justify-between gap-4 border-b border-gray-200/80 px-6 py-5 dark:border-gray-800">
              <div className="min-w-0">
                <DialogHeader>
                  <DialogTitle>{date ? formatDateLabel(date) : DIALOG_TEXT.editLog}</DialogTitle>
                </DialogHeader>
                <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                  {ready && (loadedLog?.id || draft.trim()) ? (
                    <SaveStatus status={status} onRetry={() => { void saveNow() }} />
                  ) : (
                    <span className="text-xs text-gray-500 dark:text-gray-400" role="status">
                      {loadError ? PAGE_TEXT.loadFail : ready ? PAGE_TEXT.historyEmptyLog : PAGE_TEXT.loading}
                    </span>
                  )}
                  {ready ? (
                    <span className="text-xs text-gray-400 dark:text-gray-500">
                      {chars} {PAGE_TEXT.wordUnit}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 w-8 p-0"
                  onClick={() => { void handleStepDay(-1) }}
                  aria-label={PAGE_TEXT.historyPrevDay}
                  title={PAGE_TEXT.historyPrevDay}
                  disabled={saving}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 w-8 p-0"
                  onClick={() => { void handleStepDay(1) }}
                  aria-label={PAGE_TEXT.historyNextDay}
                  title={PAGE_TEXT.historyNextDay}
                  disabled={!canGoNext || saving}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-1 h-8 w-8 p-0 text-gray-400"
                  onClick={() => handleOpenChange(false)}
                  aria-label={DIALOG_TEXT.close}
                  disabled={saving}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {loadError ? (
                <div className="flex flex-col items-start gap-3 rounded-xl border border-gray-200 bg-gray-50 p-5 dark:border-gray-800 dark:bg-gray-900/50">
                  <p className="text-sm text-gray-600 dark:text-gray-300" role="alert">
                    {loadError}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { void loadRecord(date) }}
                  >
                    {PAGE_TEXT.retryLoad}
                  </Button>
                </div>
              ) : ready ? (
                <Editor value={draft} onChange={setDraft} quiet minHeight="calc(100vh - 230px)" />
              ) : (
                <div className="space-y-4">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-[52vh] w-full" />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-gray-200/80 px-6 py-4 dark:border-gray-800">
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-gray-400 hover:text-red-600 dark:text-gray-500 dark:hover:text-red-400"
                onClick={() => setDeleteOpen(true)}
                disabled={!ready || !loadedLog?.id || saving}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {PAGE_TEXT.deleteRecord}
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => { void handleManualSave() }}
                  disabled={!ready || saving || !draft.trim()}
                >
                  <Save className="h-3.5 w-3.5" />
                  {PAGE_TEXT.save}
                </Button>
                <Button variant="default" size="sm" onClick={() => handleOpenChange(false)} disabled={saving}>
                  {DIALOG_TEXT.close}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={async () => {
          if (!date) return
          await saveLog({ date, content: '' })
          if (onDeleted) await onDeleted(date)
          requestSeqRef.current += 1
          onClose()
        }}
      />
    </>
  )
}
