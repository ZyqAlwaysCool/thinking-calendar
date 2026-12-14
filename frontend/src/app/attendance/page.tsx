'use client'

import { useEffect, useMemo, useState } from 'react'
import { endOfMonth, format, isAfter, isSameMonth, parseISO, setDate, startOfMonth } from 'date-fns'
import { toast } from 'react-hot-toast'
import { Clock, Mail, Plus, Send, Settings2, Trash2 } from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { PageHeader } from '@/components/page-header'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ATTENDANCE_OPTIONS, ATTENDANCE_TEXT, DIALOG_TEXT, PAGE_TEXT } from '@/lib/constants'
import {
  cn,
  formatDateLabel,
  formatDateTime,
  getCurrentMonthString,
  getTodayDate,
  getTodayString
} from '@/lib/utils'
import { useAttendanceStore } from '@/stores/use-attendance-store'
import { type AttendanceSettings, type AttendanceType } from '@/types'

type AttendanceTab = 'records' | 'settings' | 'history'

const AttendancePage = () => {
  const todayDate = useMemo(() => getTodayDate(), [])
  const today = useMemo(() => getTodayString(), [])
  const currentMonth = useMemo(() => getCurrentMonthString(), [])
  const minDate = useMemo(() => format(startOfMonth(todayDate), 'yyyy-MM-dd'), [todayDate])

  const [activeTab, setActiveTab] = useState<AttendanceTab>('records')
  const [addOpen, setAddOpen] = useState(false)
  const [attendanceDate, setAttendanceDate] = useState(today)
  const [attendanceType, setAttendanceType] = useState<AttendanceType>('in')
  const [attendanceNote, setAttendanceNote] = useState('')
  const [pushTarget, setPushTarget] = useState<string | null>(null)
  const [attendanceSettings, setAttendanceSettings] = useState<AttendanceSettings>({
    monthlyLimit: 8,
    pushDay: 'last',
    pushTime: '09:00',
    email: '',
    lastPushedMonth: ''
  })
  const [emailError, setEmailError] = useState(false)
  const [settingsLoaded, setSettingsLoaded] = useState(false)

  const {
    settings,
    records,
    summary,
    loadingSettings,
    loadingRecords,
    loadingHistory,
    savingSettings,
    savingRecord,
    deletingRecord,
    pushingMonth,
    isEditing,
    history,
    settingsSaved,
    fetchSettings,
    fetchRecords,
    fetchHistory,
    triggerManualPush,
    saveSettings,
    saveRecord,
    deleteRecord,
    setEditing,
    resetSettingsSaved
  } = useAttendanceStore()

  useEffect(() => {
    const load = async () => {
      try {
        await fetchSettings()
        await fetchRecords(currentMonth)
        await fetchHistory()
      } catch {
        // 错误提示由状态层处理
      }
    }
    void load()
  }, [fetchSettings, fetchRecords, fetchHistory, currentMonth])

  useEffect(() => {
    if (loadingSettings) return
    if (!settingsLoaded || !isEditing) {
      setAttendanceSettings(settings)
      setSettingsLoaded(true)
    }
  }, [settings, isEditing, settingsLoaded, loadingSettings])

  useEffect(() => {
    if (isEditing) resetSettingsSaved()
  }, [attendanceSettings, isEditing, resetSettingsSaved])

  const dayOptions = useMemo(() => Array.from({ length: 31 }, (_, index) => String(index + 1)), [])
  const attendanceLimit = summary.limit > 0 ? summary.limit : attendanceSettings.monthlyLimit
  const attendanceUsed = summary.used
  const usageRate = attendanceLimit > 0 ? Math.min(100, Math.round((attendanceUsed / attendanceLimit) * 100)) : 0
  const attendanceStatusLocked = summary.locked
  const sortedAttendance = useMemo(() => [...records].sort((a, b) => (a.date < b.date ? 1 : -1)), [records])
  const selectedPush = history.find(item => item.month === pushTarget)

  const pushDayLabel = useMemo(() => {
    if (attendanceSettings.pushDay === 'last') return ATTENDANCE_TEXT.lastDayLabel
    const dayNumber = Number(attendanceSettings.pushDay)
    if (!Number.isFinite(dayNumber)) return ATTENDANCE_TEXT.lastDayLabel
    const monthEnd = endOfMonth(todayDate)
    const targetDay = setDate(todayDate, dayNumber)
    if (isAfter(targetDay, monthEnd)) return ATTENDANCE_TEXT.lastDayLabel
    return `${dayNumber}${ATTENDANCE_TEXT.daySuffix}`
  }, [attendanceSettings.pushDay, todayDate])

  const submitAttendanceRecord = async (dateStr: string, type: AttendanceType, note: string) => {
    if (attendanceStatusLocked) {
      toast.error(ATTENDANCE_TEXT.lockedActionForbidden)
      return false
    }
    if (!dateStr) {
      toast.error(ATTENDANCE_TEXT.dateRequired)
      return false
    }
    const existingIndex = records.findIndex(item => item.date === dateStr && item.type === type)
    if (existingIndex === -1 && attendanceUsed >= attendanceLimit) {
      toast.error(ATTENDANCE_TEXT.limitReached)
      return false
    }
    const selected = parseISO(dateStr)
    if (!isSameMonth(selected, todayDate)) {
      toast.error(ATTENDANCE_TEXT.crossMonthForbidden)
      return false
    }
    if (isAfter(selected, todayDate)) {
      toast.error(ATTENDANCE_TEXT.futureDateForbidden)
      return false
    }
    try {
      return await saveRecord({ date: dateStr, type, note: note.trim() })
    } catch {
      return false
    }
  }

  const handleAddAttendance = async () => {
    const saved = await submitAttendanceRecord(attendanceDate, attendanceType, attendanceNote)
    if (saved) {
      setAttendanceNote('')
      setAddOpen(false)
    }
  }

  const handleQuickToday = async (type: AttendanceType) => {
    await submitAttendanceRecord(today, type, '')
  }

  const handleRemoveAttendance = async (id: string) => {
    if (attendanceStatusLocked) {
      toast.error(ATTENDANCE_TEXT.lockedActionForbidden)
      return
    }
    try {
      await deleteRecord(id)
    } catch {
      // 错误提示由状态层处理
    }
  }

  const handleSaveSettings = async () => {
    const trimmedEmail = attendanceSettings.email.trim()
    if (!trimmedEmail) {
      setEmailError(true)
      return
    }
    setEmailError(false)
    try {
      await saveSettings({
        monthlyLimit: attendanceSettings.monthlyLimit,
        pushDay: attendanceSettings.pushDay,
        pushTime: attendanceSettings.pushTime,
        email: trimmedEmail
      })
    } catch {
      // 错误提示由状态层处理
    }
  }

  const handleEditSettings = () => {
    setEditing(true)
    setEmailError(false)
    resetSettingsSaved()
  }

  const handleCancelEdit = () => {
    setAttendanceSettings(settings)
    setEditing(false)
    setEmailError(false)
  }

  const handleManualPush = async (month: string) => {
    try {
      const triggered = await triggerManualPush(month)
      if (!triggered) return
      if (month === currentMonth) await fetchRecords(currentMonth, true)
      setPushTarget(null)
    } catch {
      // 错误提示由状态层处理
    }
  }

  const pushStatusMeta = (status: string) => {
    if (status === 'sent') return { label: ATTENDANCE_TEXT.pushStatusSent, variant: 'default' as const }
    if (status === 'failed') return { label: ATTENDANCE_TEXT.pushStatusFailed, variant: 'danger' as const }
    if (status === 'pending') return { label: ATTENDANCE_TEXT.pushStatusPending, variant: 'secondary' as const }
    return { label: ATTENDANCE_TEXT.pushStatusNotPushed, variant: 'outline' as const }
  }

  const tabs: Array<{ value: AttendanceTab; label: string }> = [
    { value: 'records', label: ATTENDANCE_TEXT.tabRecords },
    { value: 'settings', label: ATTENDANCE_TEXT.tabSettings },
    { value: 'history', label: ATTENDANCE_TEXT.tabHistory }
  ]

  const pageLoading = loadingSettings || loadingRecords

  return (
    <PageShell>
      <PageHeader
        eyebrow={ATTENDANCE_TEXT.eyebrow}
        title={ATTENDANCE_TEXT.pageTitle}
        description={ATTENDANCE_TEXT.pageSubtitle}
        action={
          activeTab === 'records' ? (
            <Button size="sm" className="gap-1.5" onClick={() => setAddOpen(true)} disabled={attendanceStatusLocked}>
              <Plus className="h-4 w-4" />
              {ATTENDANCE_TEXT.addAction}
            </Button>
          ) : null
        }
      />

      <div className="mb-7 inline-flex rounded-xl bg-gray-100 p-1 dark:bg-gray-900">
        {tabs.map(tab => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setActiveTab(tab.value)}
            className={cn(
              'rounded-lg px-4 py-2 text-xs font-medium transition-all duration-200 sm:text-sm',
              activeTab === tab.value
                ? 'bg-white text-gray-950 shadow-subtle dark:bg-gray-800 dark:text-gray-50'
                : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {pageLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : null}

      {!pageLoading && activeTab === 'records' ? (
        <div className="space-y-7">
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
              <div className="text-xs font-medium text-gray-400 dark:text-gray-500">{ATTENDANCE_TEXT.usageLabel}</div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-semibold tracking-tight text-gray-950 dark:text-gray-50">
                  {attendanceUsed}
                </span>
                <span className="text-sm text-gray-400">
                  / {attendanceLimit} {ATTENDANCE_TEXT.countUnit}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
              <div className="flex items-center justify-between text-xs font-medium text-gray-400 dark:text-gray-500">
                <span>{ATTENDANCE_TEXT.usageProgressLabel}</span>
                <span className="font-semibold text-gray-900 dark:text-gray-100">{usageRate}%</span>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    usageRate >= 100
                      ? 'bg-red-600 dark:bg-red-500'
                      : 'bg-gray-900 dark:bg-gray-100'
                  )}
                  style={{ width: `${usageRate}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
              <div className="flex items-center justify-between text-xs font-medium text-gray-400 dark:text-gray-500">
                <span>{ATTENDANCE_TEXT.currentStatusLabel}</span>
                <Badge variant={attendanceStatusLocked ? 'secondary' : 'default'}>
                  {attendanceStatusLocked ? ATTENDANCE_TEXT.statusLocked : ATTENDANCE_TEXT.statusOpen}
                </Badge>
              </div>
              <p className="mt-3 text-xs leading-5 text-gray-500 dark:text-gray-400">
                {attendanceStatusLocked ? ATTENDANCE_TEXT.lockedHint : ATTENDANCE_TEXT.openHint}
              </p>
            </div>
          </section>

          <section className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {ATTENDANCE_TEXT.sectionTitle}
                </h2>
                <Badge variant="secondary">
                  {sortedAttendance.length} {ATTENDANCE_TEXT.itemCountUnit}
                </Badge>
              </div>

              {!attendanceStatusLocked ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                    disabled={savingRecord}
                    onClick={() => { void handleQuickToday('in') }}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {ATTENDANCE_TEXT.quickAddTodayIn}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                    disabled={savingRecord}
                    onClick={() => { void handleQuickToday('out') }}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {ATTENDANCE_TEXT.quickAddTodayOut}
                  </Button>
                </div>
              ) : null}
            </div>

            {sortedAttendance.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 py-14 text-center text-sm text-gray-400 dark:border-gray-800 dark:text-gray-500">
                {ATTENDANCE_TEXT.emptyRecords}
              </div>
            ) : (
              <div className="divide-y divide-gray-100 dark:divide-gray-800/80">
                {sortedAttendance.map(item => (
                  <div
                    key={item.id}
                    className="grid items-center gap-3 py-3.5 sm:grid-cols-[180px_100px_minmax(0,1fr)_40px]"
                  >
                    <div className="text-sm font-medium text-gray-900 dark:text-gray-100">
                      {formatDateLabel(item.date)}
                    </div>
                    <div>
                      <Badge variant="outline">
                        {item.type === 'in' ? ATTENDANCE_TEXT.typeIn : ATTENDANCE_TEXT.typeOut}
                      </Badge>
                    </div>
                    <div className="truncate text-sm text-gray-500 dark:text-gray-400">
                      {item.note || ATTENDANCE_TEXT.noteEmpty}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-gray-400 hover:text-red-600 dark:text-gray-500 dark:hover:text-red-400"
                      disabled={attendanceStatusLocked || deletingRecord}
                      onClick={() => { void handleRemoveAttendance(item.id) }}
                      aria-label={ATTENDANCE_TEXT.actionDelete}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {!pageLoading && activeTab === 'settings' ? (
        <div className="max-w-[780px] space-y-6">
          <section className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200">
                <Mail className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {ATTENDANCE_TEXT.scheduleTitle}
                </div>
                <p className="mt-0.5 text-xs text-gray-400 dark:text-gray-500">{ATTENDANCE_TEXT.scheduleSubtitle}</p>
                <div className="mt-4 grid gap-4 rounded-xl bg-gray-50 p-4 text-sm dark:bg-gray-950/60 sm:grid-cols-2">
                  <div>
                    <div className="text-xs text-gray-400">{ATTENDANCE_TEXT.pushDayLabel}</div>
                    <div className="mt-1 font-medium text-gray-800 dark:text-gray-200">
                      {pushDayLabel} {attendanceSettings.pushTime}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-400">{ATTENDANCE_TEXT.pushEmailLabel}</div>
                    <div className="mt-1 truncate font-medium text-gray-800 dark:text-gray-200">
                      {attendanceSettings.email || ATTENDANCE_TEXT.emailUnset}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {ATTENDANCE_TEXT.settingsTitle}
                </h2>
                <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">{ATTENDANCE_TEXT.settingsHint}</p>
              </div>
              {!isEditing ? (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={handleEditSettings}>
                  <Settings2 className="h-3.5 w-3.5" />
                  {ATTENDANCE_TEXT.editSettings}
                </Button>
              ) : null}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Label>{ATTENDANCE_TEXT.limitSettingLabel}</Label>
                <Input
                  type="number"
                  min={0}
                  value={attendanceSettings.monthlyLimit}
                  disabled={!isEditing || savingSettings}
                  onChange={event => {
                    const nextValue = Number(event.target.value)
                    setAttendanceSettings(prev => ({
                      ...prev,
                      monthlyLimit: Number.isFinite(nextValue) ? Math.max(0, nextValue) : 0
                    }))
                  }}
                  className="mt-2"
                />
              </div>

              <div>
                <Label>{ATTENDANCE_TEXT.pushDayLabel}</Label>
                <Select
                  value={attendanceSettings.pushDay}
                  onValueChange={value => setAttendanceSettings(prev => ({ ...prev, pushDay: value }))}
                  disabled={!isEditing || savingSettings}
                >
                  <SelectTrigger className="mt-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-[280px]">
                    <SelectItem value="last">{ATTENDANCE_TEXT.lastDayLabel}</SelectItem>
                    {dayOptions.map(day => (
                      <SelectItem key={day} value={day}>
                        {day}
                        {ATTENDANCE_TEXT.daySuffix}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>{ATTENDANCE_TEXT.pushTimeLabel}</Label>
                <Input
                  type="time"
                  step={60}
                  value={attendanceSettings.pushTime}
                  disabled={!isEditing || savingSettings}
                  onChange={event => setAttendanceSettings(prev => ({ ...prev, pushTime: event.target.value }))}
                  className="mt-2"
                />
              </div>

              <div>
                <Label>{ATTENDANCE_TEXT.pushEmailLabel}</Label>
                <Input
                  value={attendanceSettings.email}
                  disabled={!isEditing || savingSettings}
                  placeholder={ATTENDANCE_TEXT.emailPlaceholder}
                  onChange={event => {
                    setAttendanceSettings(prev => ({ ...prev, email: event.target.value }))
                    if (emailError) setEmailError(false)
                  }}
                  className={cn('mt-2', emailError && 'border-red-400 focus-visible:ring-red-100')}
                />
                {emailError ? <div className="mt-1.5 text-xs text-red-600">{ATTENDANCE_TEXT.emailRequired}</div> : null}
              </div>
            </div>

            {isEditing ? (
              <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-gray-100 pt-5 dark:border-gray-800">
                {settingsSaved ? (
                  <span className="mr-auto text-xs text-gray-400">{ATTENDANCE_TEXT.settingsSavedHint}</span>
                ) : null}
                {settings.email ? (
                  <Button variant="outline" size="sm" onClick={handleCancelEdit} disabled={savingSettings}>
                    {ATTENDANCE_TEXT.cancelEdit}
                  </Button>
                ) : null}
                <Button size="sm" onClick={() => { void handleSaveSettings() }} disabled={savingSettings}>
                  {savingSettings ? PAGE_TEXT.loading : ATTENDANCE_TEXT.saveSettings}
                </Button>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {!pageLoading && activeTab === 'history' ? (
        <section className="rounded-xl border border-gray-200/90 bg-white px-5 py-2 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
          {loadingHistory ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : history.length === 0 ? (
            <div className="py-16 text-center text-sm text-gray-400 dark:text-gray-500">
              {ATTENDANCE_TEXT.historyEmpty}
            </div>
          ) : (
            <Accordion type="multiple">
              {history.map(item => {
                const statusInfo = pushStatusMeta(item.push_status)
                return (
                  <AccordionItem key={item.month} value={item.month}>
                    <AccordionTrigger>
                      <div className="grid w-full items-center gap-3 pr-2 sm:grid-cols-[120px_110px_minmax(0,1fr)_auto]">
                        <span className="font-mono text-sm font-semibold text-gray-900 dark:text-gray-100">
                          {item.month}
                        </span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {item.used} / {item.limit} {ATTENDANCE_TEXT.countUnit}
                        </span>
                        <div>
                          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                        </div>
                        <div className="flex justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={pushingMonth === item.month}
                            onClick={event => {
                              event.stopPropagation()
                              setPushTarget(item.month)
                            }}
                          >
                            {pushingMonth === item.month ? ATTENDANCE_TEXT.pushingButton : ATTENDANCE_TEXT.pushNowButton}
                          </Button>
                        </div>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="grid gap-4 rounded-xl bg-gray-50 p-4 text-sm dark:bg-gray-950/60 sm:grid-cols-3">
                        <div>
                          <div className="text-xs text-gray-400">{ATTENDANCE_TEXT.pushSendAtLabel}</div>
                          <div className="mt-1 text-gray-700 dark:text-gray-300">
                            {item.send_at ? formatDateTime(item.send_at) : ATTENDANCE_TEXT.pushTimeEmpty}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-400">{ATTENDANCE_TEXT.pushSentAtLabel}</div>
                          <div className="mt-1 text-gray-700 dark:text-gray-300">
                            {item.sent_at ? formatDateTime(item.sent_at) : ATTENDANCE_TEXT.pushTimeEmpty}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-400">{ATTENDANCE_TEXT.pushErrorLabel}</div>
                          <div className="mt-1 break-all text-gray-700 dark:text-gray-300">
                            {item.error_msg || ATTENDANCE_TEXT.pushTimeEmpty}
                          </div>
                        </div>
                      </div>

                      {item.records.length > 0 ? (
                        <div className="mt-3 divide-y divide-gray-100 rounded-xl border border-gray-200/80 bg-white dark:divide-gray-800/80 dark:border-gray-800 dark:bg-gray-950/40">
                          {item.records.map(record => (
                            <div
                              key={record.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                            >
                              <span className="font-medium text-gray-800 dark:text-gray-200">
                                {formatDateLabel(record.date)}
                              </span>
                              <div className="flex items-center gap-3">
                                {record.note ? (
                                  <span className="text-xs text-gray-400">{record.note}</span>
                                ) : null}
                                <Badge variant="outline">
                                  {record.type === 'in' ? ATTENDANCE_TEXT.typeIn : ATTENDANCE_TEXT.typeOut}
                                </Badge>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </AccordionContent>
                  </AccordionItem>
                )
              })}
            </Accordion>
          )}
        </section>
      ) : null}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{ATTENDANCE_TEXT.addTitle}</DialogTitle>
          </DialogHeader>
          <div className="mt-3 space-y-4">
            <div>
              <Label>{ATTENDANCE_TEXT.dateLabel}</Label>
              <Input
                type="date"
                value={attendanceDate}
                min={minDate}
                max={today}
                disabled={attendanceStatusLocked}
                onChange={event => setAttendanceDate(event.target.value)}
                className="mt-2"
              />
            </div>
            <div>
              <Label>{ATTENDANCE_TEXT.typeLabel}</Label>
              <Select
                value={attendanceType}
                onValueChange={(value: AttendanceType) => setAttendanceType(value)}
                disabled={attendanceStatusLocked}
              >
                <SelectTrigger className="mt-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ATTENDANCE_OPTIONS.types.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{ATTENDANCE_TEXT.noteLabel}</Label>
              <Input
                value={attendanceNote}
                disabled={attendanceStatusLocked}
                placeholder={ATTENDANCE_TEXT.notePlaceholder}
                onChange={event => setAttendanceNote(event.target.value)}
                className="mt-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setAddOpen(false)}>
                {DIALOG_TEXT.close}
              </Button>
              <Button
                size="sm"
                onClick={() => { void handleAddAttendance() }}
                disabled={attendanceStatusLocked || savingRecord}
              >
                {savingRecord ? PAGE_TEXT.loading : ATTENDANCE_TEXT.addButton}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(pushTarget)} onOpenChange={openValue => { if (!openValue) setPushTarget(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{ATTENDANCE_TEXT.pushConfirmTitle}</DialogTitle>
          </DialogHeader>
          <div className="mt-3 space-y-3 rounded-xl bg-gray-50 p-4 text-sm dark:bg-gray-900/60">
            <div className="flex items-center justify-between gap-4">
              <span className="text-gray-400">{ATTENDANCE_TEXT.pushConfirmMonth}</span>
              <span className="font-mono font-medium text-gray-800 dark:text-gray-200">{selectedPush?.month}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-gray-400">{ATTENDANCE_TEXT.pushConfirmCount}</span>
              <span className="font-medium text-gray-800 dark:text-gray-200">
                {selectedPush?.records.length ?? 0} {ATTENDANCE_TEXT.itemCountUnit}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-gray-400">{ATTENDANCE_TEXT.pushConfirmEmail}</span>
              <span className="truncate font-medium text-gray-800 dark:text-gray-200">
                {settings.email || ATTENDANCE_TEXT.emailUnset}
              </span>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" size="sm" onClick={() => setPushTarget(null)}>
              {DIALOG_TEXT.close}
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              disabled={!pushTarget || !settings.email || pushingMonth === pushTarget}
              onClick={() => { if (pushTarget) void handleManualPush(pushTarget) }}
            >
              <Send className="h-3.5 w-3.5" />
              {ATTENDANCE_TEXT.pushConfirmAction}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}

export default AttendancePage
