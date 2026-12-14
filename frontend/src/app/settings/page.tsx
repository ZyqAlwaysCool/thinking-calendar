'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronRight, Keyboard, Moon, RotateCcw, Sun, User } from 'lucide-react'
import { PageShell } from '@/components/page-shell'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Editor } from '@/components/editor'
import { SaveStatus } from '@/components/save-status'
import { useAutoSave } from '@/lib/use-auto-save'
import { DIALOG_TEXT, PAGE_TEXT } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { useSettingsStore } from '@/stores/use-settings-store'
import { useAuthStore } from '@/stores/use-auth-store'
import { useDarkMode } from '@/app/providers'

const SettingsPage = () => {
  const { settings, loading, saving, fetchSettings, updateSettings } = useSettingsStore()
  const { user } = useAuthStore()
  const { dark, setDark } = useDarkMode()

  const [weekOpen, setWeekOpen] = useState(false)
  const [monthOpen, setMonthOpen] = useState(false)
  const [weekDraft, setWeekDraft] = useState('')
  const [monthDraft, setMonthDraft] = useState('')

  useEffect(() => {
    void fetchSettings().catch(() => {})
  }, [fetchSettings])

  useEffect(() => {
    if (!settings) return
    if (!weekOpen) setWeekDraft(settings.reportTemplateWeek)
    if (!monthOpen) setMonthDraft(settings.reportTemplateMonth)
  }, [settings, weekOpen, monthOpen])

  const weekAutoSave = useAutoSave({
    value: weekDraft,
    savedValue: settings?.reportTemplateWeek ?? '',
    enabled: weekOpen && Boolean(settings),
    onSave: async nextContent => {
      if (!settings) return
      await updateSettings(
        {
          reportTemplateWeek: nextContent,
          reportTemplateMonth: settings.reportTemplateMonth
        },
        true
      )
    }
  })

  const monthAutoSave = useAutoSave({
    value: monthDraft,
    savedValue: settings?.reportTemplateMonth ?? '',
    enabled: monthOpen && Boolean(settings),
    onSave: async nextContent => {
      if (!settings) return
      await updateSettings(
        {
          reportTemplateWeek: settings.reportTemplateWeek,
          reportTemplateMonth: nextContent
        },
        true
      )
    }
  })

  const previewText = useMemo(
    () => ({
      week: weekDraft || PAGE_TEXT.settingsEmpty,
      month: monthDraft || PAGE_TEXT.settingsEmpty
    }),
    [weekDraft, monthDraft]
  )

  const handleSaveWeek = async () => {
    if (await weekAutoSave.saveNow(true)) setWeekOpen(false)
  }

  const handleSaveMonth = async () => {
    if (await monthAutoSave.saveNow(true)) setMonthOpen(false)
  }

  const templateCards = [
    {
      title: PAGE_TEXT.settingsWeekTitle,
      desc: PAGE_TEXT.settingsWeekDesc,
      value: previewText.week,
      customized: Boolean(weekDraft.trim()),
      onClick: () => setWeekOpen(true)
    },
    {
      title: PAGE_TEXT.settingsMonthTitle,
      desc: PAGE_TEXT.settingsMonthDesc,
      value: previewText.month,
      customized: Boolean(monthDraft.trim()),
      onClick: () => setMonthOpen(true)
    }
  ]

  const shortcuts = [
    { keys: '⌘ / Ctrl + K', desc: PAGE_TEXT.shortcutCommandDesc },
    { keys: '⌘ / Ctrl + S', desc: PAGE_TEXT.shortcutSaveDesc },
    { keys: 'ESC', desc: PAGE_TEXT.shortcutEscDesc }
  ]

  return (
    <PageShell>
      <div className="mx-auto max-w-[920px] space-y-8">
        <PageHeader
          eyebrow={PAGE_TEXT.settingsEyebrow}
          title={PAGE_TEXT.settingsTitle}
          description={PAGE_TEXT.settingsDescription}
        />

        <section>
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {PAGE_TEXT.settingsTemplatesHeading}
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{PAGE_TEXT.settingsTemplatesDesc}</p>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-44 w-full" />
              <Skeleton className="h-44 w-full" />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {templateCards.map(item => (
                <button
                  key={item.title}
                  type="button"
                  onClick={item.onClick}
                  className={cn(
                    'group flex flex-col justify-between rounded-xl border border-gray-200/90 bg-white p-5 text-left',
                    'shadow-subtle hover:border-gray-300 hover:shadow-card dark:border-gray-800 dark:bg-gray-900/60',
                    'dark:hover:border-gray-700 transition-all duration-200'
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">{item.title}</span>
                      <Badge variant={item.customized ? 'default' : 'outline'}>
                        {item.customized ? PAGE_TEXT.settingsCustomTag : PAGE_TEXT.settingsDefaultTag}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{item.desc}</p>
                    <div
                      className={cn(
                        'mt-4 line-clamp-3 rounded-lg border border-gray-100 bg-gray-50/80 p-3 text-xs leading-5',
                        'dark:border-gray-800 dark:bg-gray-950/80',
                        item.customized
                          ? 'whitespace-pre-wrap text-gray-700 dark:text-gray-200'
                          : 'text-gray-500 dark:text-gray-400'
                      )}
                    >
                      {item.value}
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-end gap-1 text-xs font-medium text-gray-500 group-hover:text-gray-950 dark:text-gray-400 dark:group-hover:text-gray-100">
                    <span>{PAGE_TEXT.settingsEdit}</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {PAGE_TEXT.settingsAppearanceHeading}
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{PAGE_TEXT.settingsAppearanceDesc}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                key: 'light',
                active: !dark,
                icon: Sun,
                label: PAGE_TEXT.settingsThemeLightLabel,
                desc: PAGE_TEXT.settingsThemeLightDesc,
                onSelect: () => setDark(false)
              },
              {
                key: 'dark',
                active: dark,
                icon: Moon,
                label: PAGE_TEXT.settingsThemeDarkLabel,
                desc: PAGE_TEXT.settingsThemeDarkDesc,
                onSelect: () => setDark(true)
              }
            ].map(option => {
              const Icon = option.icon
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={option.onSelect}
                  className={cn(
                    'flex items-start justify-between gap-3 rounded-xl border p-4 text-left hover:scale-[1.01] transition-all duration-200',
                    option.active
                      ? 'border-gray-900 bg-white shadow-subtle dark:border-gray-200 dark:bg-gray-900'
                      : 'border-gray-200/90 bg-white/80 hover:border-gray-300 dark:border-gray-800 dark:bg-gray-900/60 dark:hover:border-gray-700'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">{option.label}</div>
                      <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{option.desc}</div>
                    </div>
                  </div>
                  {option.active ? (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-950">
                      <Check className="h-3 w-3" />
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl border border-gray-200/90 bg-white px-5 py-4 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200">
                <User className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs text-gray-400">{PAGE_TEXT.settingsAccountLabel}</div>
                <div className="mt-0.5 text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {user?.username || PAGE_TEXT.userMenuGuest}
                </div>
              </div>
            </div>
            {user?.userId ? <Badge variant="outline" className="font-mono text-[11px]">{user.userId}</Badge> : null}
          </div>
        </section>

        <section className="rounded-xl border border-gray-200/90 bg-white p-5 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
            <Keyboard className="h-4 w-4 text-gray-400" />
            {PAGE_TEXT.settingsShortcutsHeading}
          </div>
          <div className="divide-y divide-gray-100 dark:divide-gray-800/80">
            {shortcuts.map(item => (
              <div key={item.keys} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <span className="text-xs text-gray-500 dark:text-gray-400">{item.desc}</span>
                <kbd className="rounded-md border border-gray-200 bg-gray-50 px-2 py-1 font-mono text-[11px] font-medium text-gray-700 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-300">
                  {item.keys}
                </kbd>
              </div>
            ))}
          </div>
        </section>
      </div>

      <Dialog open={weekOpen} onOpenChange={openValue => { if (openValue) setWeekOpen(true); else void handleSaveWeek() }}>
        <DialogContent className="max-w-[760px]">
          <DialogHeader>
            <DialogTitle>{PAGE_TEXT.settingsWeekTitle}</DialogTitle>
          </DialogHeader>
          <div className="mt-2 flex items-center justify-between gap-2">
            <SaveStatus status={weekAutoSave.status} onRetry={() => { void weekAutoSave.saveNow() }} />
            {weekDraft.trim() ? (
              <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => setWeekDraft('')}>
                <RotateCcw className="h-3 w-3" />
                {PAGE_TEXT.settingsClearTemplate}
              </Button>
            ) : null}
          </div>
          <div className="mt-3">
            <Editor value={weekDraft} onChange={setWeekDraft} minHeight="340px" />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" size="sm" onClick={() => { void handleSaveWeek() }}>
              {DIALOG_TEXT.close}
            </Button>
            <Button size="sm" onClick={() => { void handleSaveWeek() }} disabled={saving}>
              {saving ? PAGE_TEXT.loading : PAGE_TEXT.settingsSave}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={monthOpen} onOpenChange={openValue => { if (openValue) setMonthOpen(true); else void handleSaveMonth() }}>
        <DialogContent className="max-w-[760px]">
          <DialogHeader>
            <DialogTitle>{PAGE_TEXT.settingsMonthTitle}</DialogTitle>
          </DialogHeader>
          <div className="mt-2 flex items-center justify-between gap-2">
            <SaveStatus status={monthAutoSave.status} onRetry={() => { void monthAutoSave.saveNow() }} />
            {monthDraft.trim() ? (
              <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => setMonthDraft('')}>
                <RotateCcw className="h-3 w-3" />
                {PAGE_TEXT.settingsClearTemplate}
              </Button>
            ) : null}
          </div>
          <div className="mt-3">
            <Editor value={monthDraft} onChange={setMonthDraft} minHeight="340px" />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" size="sm" onClick={() => { void handleSaveMonth() }}>
              {DIALOG_TEXT.close}
            </Button>
            <Button size="sm" onClick={() => { void handleSaveMonth() }} disabled={saving}>
              {saving ? PAGE_TEXT.loading : PAGE_TEXT.settingsSave}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}

export default SettingsPage
