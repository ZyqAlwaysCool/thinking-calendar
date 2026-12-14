import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        'flex h-10 w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm text-gray-900',
        'placeholder:text-gray-400 hover:border-gray-300 focus-visible:border-gray-400 focus-visible:outline-none',
        'focus-visible:ring-2 focus-visible:ring-gray-200 disabled:cursor-not-allowed disabled:opacity-50',
        'dark:border-gray-800 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500',
        'dark:hover:border-gray-700 dark:focus-visible:border-gray-600 dark:focus-visible:ring-gray-800',
        'transition-all duration-200',
        className
      )}
      ref={ref}
      {...props}
    />
  )
)

Input.displayName = 'Input'
