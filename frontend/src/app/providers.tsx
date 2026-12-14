'use client'

import { type ReactNode, useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import { MswProvider } from '@/components/msw-provider'
import { useThemeStore } from '@/stores/use-theme-store'

type Props = {
  children: ReactNode
}

export const useDarkMode = () => {
  const { dark, toggleTheme, setDark } = useThemeStore()
  return { dark, toggle: toggleTheme, setDark }
}

export const Providers = ({ children }: Props) => {
  const initTheme = useThemeStore(state => state.initTheme)
  const dark = useThemeStore(state => state.dark)

  useEffect(() => {
    initTheme()
  }, [initTheme])

  return (
    <>
      <MswProvider />
      {children}
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 2600,
          style: {
            borderRadius: '12px',
            background: dark ? '#18181b' : '#18181b',
            color: '#fafafa',
            border: dark ? '1px solid #27272a' : '1px solid #27272a',
            fontSize: '13px',
            padding: '10px 14px',
            boxShadow: '0 12px 32px -8px rgba(0, 0, 0, 0.25)'
          }
        }}
      />
    </>
  )
}
