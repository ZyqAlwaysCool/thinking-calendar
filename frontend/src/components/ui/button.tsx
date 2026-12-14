import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-medium',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:ring-offset-2',
    'dark:focus-visible:ring-gray-600 dark:focus-visible:ring-offset-gray-950',
    'disabled:pointer-events-none disabled:opacity-45',
    'hover:scale-105 active:scale-[0.98] transition-all duration-200'
  ].join(' '),
  {
    variants: {
      variant: {
        default: [
          'bg-gray-900 text-white shadow-subtle hover:bg-gray-800',
          'dark:bg-gray-100 dark:text-gray-950 dark:hover:bg-white'
        ].join(' '),
        secondary: [
          'bg-gray-100 text-gray-800 hover:bg-gray-200',
          'dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700'
        ].join(' '),
        outline: [
          'border border-gray-200 bg-white text-gray-800 shadow-subtle hover:border-gray-300 hover:bg-gray-50',
          'dark:border-gray-800 dark:bg-gray-950 dark:text-gray-100 dark:hover:border-gray-700 dark:hover:bg-gray-900'
        ].join(' '),
        ghost: [
          'text-gray-600 hover:bg-gray-100 hover:text-gray-950',
          'dark:text-gray-300 dark:hover:bg-gray-800/80 dark:hover:text-gray-50'
        ].join(' '),
        danger: 'bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:text-white dark:hover:bg-red-500'
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 px-3 py-1.5 text-xs',
        lg: 'h-11 px-6 text-sm'
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
)

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  }
)

Button.displayName = 'Button'
