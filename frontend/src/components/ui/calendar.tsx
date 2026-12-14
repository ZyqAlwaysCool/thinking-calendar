import { DayPicker } from 'react-day-picker'
import { zhCN } from 'date-fns/locale'
import { cn } from '@/lib/utils'

type CalendarProps = React.ComponentProps<typeof DayPicker>

export const Calendar = ({ className, classNames, showOutsideDays = true, ...props }: CalendarProps) => (
  <DayPicker
    showOutsideDays={showOutsideDays}
    locale={props.locale ?? zhCN}
    className={cn(
      'rounded-xl border border-gray-200/90 bg-white p-4 shadow-subtle dark:border-gray-800 dark:bg-gray-900/60',
      className
    )}
    classNames={{
      months: 'flex flex-col space-y-4',
      month: 'space-y-3',
      caption: 'flex items-center justify-between px-1 text-sm font-medium text-gray-900 dark:text-gray-100',
      caption_label: 'text-sm font-semibold tracking-tight',
      nav: 'flex items-center gap-1',
      nav_button: [
        'inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100',
        'hover:text-gray-950 hover:scale-105 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-gray-50',
        'transition-all duration-200'
      ].join(' '),
      head_row: 'grid grid-cols-7 text-center text-[11px] font-medium text-gray-400 dark:text-gray-500',
      head_cell: 'py-1.5',
      row: 'mt-0.5 grid grid-cols-7 text-center',
      cell: 'relative p-0.5 text-sm',
      day: [
        'flex h-9 w-9 items-center justify-center rounded-lg text-sm text-gray-700 hover:bg-gray-100',
        'hover:text-gray-950 hover:scale-105 dark:text-gray-200 dark:hover:bg-gray-800 dark:hover:text-gray-50',
        'transition-all duration-200'
      ].join(' '),
      day_selected: [
        'flex h-9 w-9 items-center justify-center rounded-lg bg-gray-900 text-white hover:bg-gray-800',
        'dark:bg-gray-100 dark:text-gray-950 dark:hover:bg-white transition-all duration-200'
      ].join(' '),
      day_today: 'ring-1 ring-gray-900 font-semibold dark:ring-gray-100',
      day_outside: 'text-gray-300 dark:text-gray-700',
      day_disabled: 'pointer-events-none text-gray-300 opacity-50 dark:text-gray-700',
      ...classNames
    }}
    {...props}
  />
)
