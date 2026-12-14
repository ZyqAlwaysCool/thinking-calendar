'use client'

import { AlertCircle, CheckCircle2, Clock3, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PAGE_TEXT } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { type AutoSaveStatus } from '@/types'

type SaveStatusProps = {
  status: AutoSaveStatus
  onRetry: () => void
}

const iconMap = {
  saved: CheckCircle2,
  pending: Clock3,
  saving: Loader2,
  error: AlertCircle,
  empty: AlertCircle
}

export const SaveStatus = ({ status, onRetry }: SaveStatusProps) => {
  const Icon = iconMap[status]
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        status === 'error'
          ? 'border-red-200 bg-red-50 text-red-600 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400'
          : 'border-gray-200/80 bg-gray-50 text-gray-500 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400'
      )}
      role="status"
    >
      <Icon className={cn('h-3.5 w-3.5', status === 'saving' && 'animate-spin')} />
      <span>{PAGE_TEXT.autoSaveStatus[status]}</span>
      {status === 'error' ? (
        <Button size="sm" variant="ghost" className="h-6 px-1.5 text-xs" onClick={onRetry}>
          {PAGE_TEXT.retrySave}
        </Button>
      ) : null}
    </div>
  )
}
