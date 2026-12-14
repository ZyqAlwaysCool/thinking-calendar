import * as AccordionPrimitive from '@radix-ui/react-accordion'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Accordion = AccordionPrimitive.Root

export const AccordionItem = ({ className, ...props }: AccordionPrimitive.AccordionItemProps) => (
  <AccordionPrimitive.Item
    className={cn('border-b border-gray-200/80 last:border-b-0 dark:border-gray-800', className)}
    {...props}
  />
)

export const AccordionTrigger = ({ className, children, ...props }: AccordionPrimitive.AccordionTriggerProps) => (
  <AccordionPrimitive.Header className="flex">
    <AccordionPrimitive.Trigger
      className={cn(
        'group flex flex-1 items-center justify-between gap-3 py-4 text-left text-sm font-medium text-gray-800',
        'hover:text-gray-950 dark:text-gray-200 dark:hover:text-gray-50 transition-colors duration-200',
        '[&[data-state=open]>svg]:rotate-180',
        className
      )}
      {...props}
    >
      <div className="min-w-0 flex-1">{children}</div>
      <ChevronDown className="h-4 w-4 shrink-0 text-gray-400 transition-transform duration-200" />
    </AccordionPrimitive.Trigger>
  </AccordionPrimitive.Header>
)

export const AccordionContent = ({ className, children, ...props }: AccordionPrimitive.AccordionContentProps) => (
  <AccordionPrimitive.Content
    className={cn(
      'overflow-hidden text-sm text-gray-700 transition-all duration-200',
      'data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down dark:text-gray-300',
      className
    )}
    {...props}
  >
    <div className="pb-4">{children}</div>
  </AccordionPrimitive.Content>
)
