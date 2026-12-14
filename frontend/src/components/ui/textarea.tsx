import { forwardRef, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[88px] w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800',
        'placeholder:text-gray-400 hover:border-gray-300 focus-visible:border-gray-400 focus-visible:outline-none',
        'focus-visible:ring-2 focus-visible:ring-gray-200 disabled:cursor-not-allowed disabled:opacity-50',
        'dark:border-gray-800 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500',
        'dark:hover:border-gray-700 dark:focus-visible:border-gray-600 dark:focus-visible:ring-gray-800',
        'transition-all duration-200',
        className
      )}
      {...props}
    />
  )
)

Textarea.displayName = 'Textarea'
