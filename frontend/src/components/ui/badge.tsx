import { cva, type VariantProps } from 'class-variance-authority'
import { type HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors duration-200',
  {
    variants: {
      variant: {
        default: 'bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-950',
        secondary: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200',
        outline: 'border border-gray-200 bg-white text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200',
        muted: 'bg-gray-100/80 text-gray-500 dark:bg-gray-900 dark:text-gray-400',
        danger: 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400'
      }
    },
    defaultVariants: {
      variant: 'secondary'
    }
  }
)

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>

export const Badge = ({ className, variant, ...props }: BadgeProps) => (
  <span className={cn(badgeVariants({ variant, className }))} {...props} />
)
