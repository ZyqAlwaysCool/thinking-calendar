'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  CalendarDays,
  ClipboardCheck,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  X
} from 'lucide-react'
import { NAV_LABELS, PAGE_TEXT } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { useDarkMode } from '@/app/providers'
import { useAuthStore } from '@/stores/use-auth-store'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from './ui/dialog'

type SidebarProps = {
  onOpenCommand: () => void
  hiddenDesktop?: boolean
}

const workItems = [
  { href: '/today', label: NAV_LABELS.today, icon: CalendarDays },
  { href: '/history', label: NAV_LABELS.history, icon: History },
  { href: '/dashboard', label: NAV_LABELS.dashboard, icon: LayoutDashboard },
  { href: '/reports', label: NAV_LABELS.reports, icon: FileText }
]

const toolItems = [
  { href: '/attendance', label: NAV_LABELS.attendance, icon: ClipboardCheck }
]

const NavLink = ({
  href,
  label,
  icon: Icon,
  active,
  onClick
}: {
  href: string
  label: string
  icon: typeof CalendarDays
  active: boolean
  onClick?: () => void
}) => (
  <Link
    href={href}
    onClick={onClick}
    className={cn(
      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:scale-105 transition-all duration-200',
      active
        ? 'bg-gray-900 text-white shadow-subtle dark:bg-white dark:text-gray-950'
        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-gray-50'
    )}
  >
    <Icon className="h-[17px] w-[17px] shrink-0" />
    <span>{label}</span>
  </Link>
)

const AccountFooter = ({ onNavigate }: { onNavigate?: () => void }) => {
  const router = useRouter()
  const { user, logout } = useAuthStore()
  const [menuOpen, setMenuOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [menuOpen])

  const name = user?.username || PAGE_TEXT.userMenuGuest
  const short = name.slice(0, 1).toUpperCase()

  const handleLogout = () => {
    logout()
    setMenuOpen(false)
    if (onNavigate) onNavigate()
    router.push('/')
  }

  return (
    <div ref={containerRef} className="relative pt-2">
      <button
        type="button"
        onClick={() => setMenuOpen(current => !current)}
        className={cn(
          'flex w-full items-center gap-2.5 rounded-xl border border-gray-200/80 bg-gray-50/70 px-2.5 py-2 text-left',
          'hover:border-gray-300 hover:bg-gray-100/80 hover:scale-[1.02] dark:border-gray-800 dark:bg-gray-900/60',
          'dark:hover:border-gray-700 dark:hover:bg-gray-900 transition-all duration-200'
        )}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-900 text-xs font-semibold text-white dark:bg-gray-100 dark:text-gray-950">
          {short}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-gray-900 dark:text-gray-100">{name}</div>
          <div className="truncate text-[11px] text-gray-400 dark:text-gray-500">{NAV_LABELS.brand}</div>
        </div>
      </button>

      {menuOpen ? (
        <div className="absolute bottom-full left-0 right-0 z-50 mb-2 rounded-xl border border-gray-200 bg-white p-1.5 shadow-card dark:border-gray-800 dark:bg-gray-950">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false)
              if (onNavigate) onNavigate()
              router.push('/settings')
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-900 transition-colors duration-150"
          >
            <Settings className="h-3.5 w-3.5 text-gray-400" />
            {PAGE_TEXT.userMenuSettings}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-100 hover:text-red-600 dark:text-gray-200 dark:hover:bg-gray-900 dark:hover:text-red-400 transition-colors duration-150"
          >
            <LogOut className="h-3.5 w-3.5 text-gray-400" />
            {PAGE_TEXT.userMenuLogout}
          </button>
        </div>
      ) : null}
    </div>
  )
}

const SidebarContent = ({
  onNavigate,
  onOpenCommand
}: {
  onNavigate?: () => void
  onOpenCommand: () => void
}) => {
  const pathname = usePathname()
  const { dark, toggle } = useDarkMode()

  return (
    <div className="flex h-full flex-col">
      <Link
        href="/today"
        onClick={onNavigate}
        className="flex items-center gap-2.5 px-2 pb-5 pt-0.5 hover:opacity-85 transition-opacity duration-200"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gray-900 text-xs font-bold tracking-tighter text-white dark:bg-gray-100 dark:text-gray-950">
          TC
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold tracking-tight text-gray-950 dark:text-gray-50">
            {NAV_LABELS.brand}
          </div>
          <div className="truncate text-[11px] text-gray-400 dark:text-gray-500">{NAV_LABELS.brandTagline}</div>
        </div>
      </Link>

      <button
        type="button"
        onClick={() => {
          if (onNavigate) onNavigate()
          onOpenCommand()
        }}
        className={cn(
          'mb-6 flex w-full items-center justify-between gap-2 rounded-lg border border-gray-200/90 bg-gray-50/80',
          'px-3 py-2 text-xs text-gray-500 hover:border-gray-300 hover:bg-gray-100 hover:text-gray-800 hover:scale-[1.02]',
          'dark:border-gray-800 dark:bg-gray-900/70 dark:text-gray-400 dark:hover:border-gray-700 dark:hover:text-gray-200',
          'transition-all duration-200'
        )}
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="h-3.5 w-3.5 shrink-0 text-gray-400" />
          <span className="truncate">{NAV_LABELS.searchTrigger}</span>
        </span>
        <kbd className="rounded border border-gray-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
          {NAV_LABELS.searchShortcut}
        </kbd>
      </button>

      <nav className="flex-1 space-y-6">
        <div>
          <div className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500">
            {NAV_LABELS.groupWork}
          </div>
          <div className="space-y-1">
            {workItems.map(item => (
              <NavLink
                key={item.href}
                {...item}
                active={pathname === item.href}
                onClick={onNavigate}
              />
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-400 dark:text-gray-500">
            {NAV_LABELS.groupTools}
          </div>
          <div className="space-y-1">
            {toolItems.map(item => (
              <NavLink
                key={item.href}
                {...item}
                active={pathname === item.href}
                onClick={onNavigate}
              />
            ))}
          </div>
        </div>
      </nav>

      <div className="space-y-1 border-t border-gray-200/80 pt-3 dark:border-gray-800">
        <NavLink
          href="/settings"
          label={NAV_LABELS.settings}
          icon={Settings}
          active={pathname === '/settings'}
          onClick={onNavigate}
        />
        <Button
          variant="ghost"
          size="sm"
          onClick={toggle}
          className="h-9 w-full justify-start gap-3 px-3 text-sm font-medium text-gray-600 dark:text-gray-400"
        >
          {dark ? <Sun className="h-[17px] w-[17px]" /> : <Moon className="h-[17px] w-[17px]" />}
          <span>{dark ? NAV_LABELS.themeLight : NAV_LABELS.themeDark}</span>
        </Button>
        <AccountFooter onNavigate={onNavigate} />
      </div>
    </div>
  )
}

const DesktopSidebar = ({ onOpenCommand, hiddenDesktop }: SidebarProps) => {
  if (hiddenDesktop) return null
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[256px] border-r border-gray-200/80 bg-white px-4 py-5 dark:border-gray-800 dark:bg-gray-950 lg:block">
      <SidebarContent onOpenCommand={onOpenCommand} />
    </aside>
  )
}

const MobileSidebar = ({ onOpenCommand }: { onOpenCommand: () => void }) => {
  const [open, setOpen] = useState(false)
  return (
    <div className="sticky top-0 z-30 flex items-center justify-between border-b border-gray-200/80 bg-white/90 px-4 py-3 backdrop-blur-md dark:border-gray-800 dark:bg-gray-950/90 lg:hidden">
      <Link href="/today" className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-900 text-[11px] font-bold text-white dark:bg-gray-100 dark:text-gray-950">
          TC
        </div>
        <span className="text-sm font-semibold tracking-tight text-gray-950 dark:text-gray-50">
          {NAV_LABELS.brand}
        </span>
      </Link>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="h-9 w-9 p-0"
          onClick={onOpenCommand}
          aria-label={NAV_LABELS.searchTrigger}
        >
          <Search className="h-4 w-4" />
        </Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-9 w-9 p-0"
              aria-label={open ? NAV_LABELS.closeMenu : NAV_LABELS.openMenu}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </DialogTrigger>
          <DialogContent className="!left-0 !top-0 !h-screen !max-h-screen !w-[276px] !max-w-none !translate-x-0 !translate-y-0 !rounded-none !border-y-0 !border-l-0 p-5">
            <DialogTitle className="sr-only">{NAV_LABELS.brand}</DialogTitle>
            <SidebarContent onNavigate={() => setOpen(false)} onOpenCommand={onOpenCommand} />
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}

export const Sidebar = ({ onOpenCommand, hiddenDesktop = false }: SidebarProps) => (
  <>
    <MobileSidebar onOpenCommand={onOpenCommand} />
    <DesktopSidebar onOpenCommand={onOpenCommand} hiddenDesktop={hiddenDesktop} />
  </>
)
