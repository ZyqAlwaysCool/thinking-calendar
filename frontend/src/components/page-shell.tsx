'use client'

import { type ReactNode, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { toast } from 'react-hot-toast'
import { Sidebar } from './sidebar'
import { Skeleton } from './ui/skeleton'
import { useAuthStore } from '@/stores/use-auth-store'
import { PAGE_TEXT } from '@/lib/constants'
import { cn } from '@/lib/utils'

const CommandPalette = dynamic(
  () => import('./command-palette').then(mod => mod.CommandPalette),
  { ssr: false }
)

type Props = {
  children: ReactNode
  focusMode?: boolean
}

export const PageShell = ({ children, focusMode = false }: Props) => (
  <ProtectedShell focusMode={focusMode}>{children}</ProtectedShell>
)

const ProtectedShell = ({ children, focusMode = false }: Props) => {
  const router = useRouter()
  const { user, initializing, restoreSession, logout, refreshAccessToken, refreshToken } = useAuthStore()
  const [commandOpen, setCommandOpen] = useState(false)

  useEffect(() => {
    void restoreSession()
  }, [restoreSession])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handler = () => {
      if (!refreshToken) {
        logout()
        router.replace('/')
        return
      }
      void refreshAccessToken()
    }
    window.addEventListener('auth:unauthorized', handler)
    return () => window.removeEventListener('auth:unauthorized', handler)
  }, [logout, router, refreshAccessToken, refreshToken])

  useEffect(() => {
    if (!initializing && !user) {
      toast.error(PAGE_TEXT.loginAuthRequired)
      router.replace('/')
    }
  }, [user, router, initializing])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen(prev => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  if (initializing) {
    return (
      <div className="min-h-screen bg-gray-50 px-6 py-8 dark:bg-gray-950 lg:pl-[288px]">
        <div className="mx-auto max-w-[1200px] space-y-6">
          <Skeleton className="h-12 w-56" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <Sidebar onOpenCommand={() => setCommandOpen(true)} hiddenDesktop={focusMode} />
      <main className={cn('w-full transition-all duration-200', focusMode ? 'lg:pl-0' : 'lg:pl-[256px]')}>
        <div className="mx-auto w-full max-w-[1380px] px-5 py-6 sm:px-7 lg:px-10 lg:py-8">
          {children}
        </div>
      </main>
      {commandOpen ? <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} /> : null}
    </div>
  )
}
