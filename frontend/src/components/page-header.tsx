import { type ReactNode } from 'react'

type PageHeaderProps = {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
  meta?: ReactNode
}

export const PageHeader = ({ eyebrow, title, description, action, meta }: PageHeaderProps) => (
  <header className="mb-7 flex flex-col gap-4 border-b border-gray-200/80 pb-6 dark:border-gray-800 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      {eyebrow ? (
        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-400 dark:text-gray-500">
          {eyebrow}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-950 dark:text-gray-50 sm:text-[26px]">
          {title}
        </h1>
        {meta}
      </div>
      {description ? (
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-gray-500 dark:text-gray-400">{description}</p>
      ) : null}
    </div>
    {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
  </header>
)
