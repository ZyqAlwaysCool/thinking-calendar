import { create } from 'zustand'

const DARK_MODE_KEY = 'tc_dark_mode'

const applyDarkClass = (enabled: boolean) => {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (enabled) root.classList.add('dark')
  else root.classList.remove('dark')
}

const detectInitialDark = (): boolean => {
  if (typeof window === 'undefined') return false
  const stored = localStorage.getItem(DARK_MODE_KEY)
  if (stored !== null) return stored === 'true'
  return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
}

type ThemeState = {
  dark: boolean
  initialized: boolean
  initTheme: () => void
  setDark: (enabled: boolean) => void
  toggleTheme: () => void
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  dark: false,
  initialized: false,
  initTheme: () => {
    const initial = detectInitialDark()
    applyDarkClass(initial)
    set({ dark: initial, initialized: true })
  },
  setDark: (enabled: boolean) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(DARK_MODE_KEY, String(enabled))
    }
    applyDarkClass(enabled)
    set({ dark: enabled, initialized: true })
  },
  toggleTheme: () => {
    const next = !get().dark
    get().setDark(next)
  }
}))
