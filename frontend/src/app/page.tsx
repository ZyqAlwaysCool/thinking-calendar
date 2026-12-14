'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'react-hot-toast'
import { Eye, EyeOff, Moon, Sun } from 'lucide-react'
import { NAV_LABELS, PAGE_TEXT } from '@/lib/constants'
import { useAuthStore } from '@/stores/use-auth-store'
import { useDarkMode } from '@/app/providers'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'

// 背景中缓慢明暗呼吸的日历矩阵点位（纯装饰）
const ambientTiles = [
  { top: '16%', left: '14%', delay: '0s' },
  { top: '24%', left: '22%', delay: '1.2s' },
  { top: '68%', left: '16%', delay: '2.4s' },
  { top: '76%', left: '26%', delay: '0.7s' },
  { top: '18%', right: '18%', delay: '1.8s' },
  { top: '30%', right: '12%', delay: '3.1s' },
  { top: '70%', right: '20%', delay: '0.4s' },
  { top: '80%', right: '13%', delay: '2.1s' }
]

const LoginPage = () => {
  const router = useRouter()
  const { dark, toggle } = useDarkMode()
  const { login, loading, user, restoreSession, initializing } = useAuthStore()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    void restoreSession()
  }, [restoreSession])

  useEffect(() => {
    if (!initializing && user) router.replace('/today')
  }, [user, router, initializing])

  const handleLogin = async () => {
    const trimmedUsername = username.trim()
    const trimmedPassword = password.trim()
    if (!trimmedUsername || !trimmedPassword) {
      toast.error(PAGE_TEXT.loginRequired)
      return
    }
    if (trimmedUsername.length < 6 || trimmedUsername.length > 20) {
      toast.error(PAGE_TEXT.loginUsernameLength)
      return
    }
    if (trimmedPassword.length < 6 || trimmedPassword.length > 32) {
      toast.error(PAGE_TEXT.loginPasswordLength)
      return
    }
    try {
      await login({ username: trimmedUsername, password: trimmedPassword })
      router.push('/today')
    } catch {
      // 错误提示由登录状态层统一处理
    }
  }

  if (!mounted || initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-5 dark:bg-gray-950">
        <div className="w-full max-w-[380px] space-y-5">
          <Skeleton className="mx-auto h-10 w-10 rounded-xl" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gray-50 px-5 dark:bg-gray-950">
      {/* 极简网格与柔和黑白光晕动效层 */}
      <div className="tc-login-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_80%)]" />
      <div className="tc-animate-float pointer-events-none absolute -top-24 left-1/2 h-[380px] w-[380px] -translate-x-1/2 rounded-full bg-gray-300/40 blur-[100px] dark:bg-gray-700/20" />
      <div className="tc-animate-float-reverse pointer-events-none absolute -bottom-28 left-1/2 h-[340px] w-[340px] -translate-x-1/2 rounded-full bg-gray-200/60 blur-[110px] dark:bg-gray-800/30" />

      {ambientTiles.map((tile, index) => (
        <span
          key={index}
          aria-hidden="true"
          style={{
            top: tile.top,
            left: tile.left,
            right: tile.right,
            animationDelay: tile.delay
          }}
          className="tc-animate-tile pointer-events-none absolute hidden h-10 w-10 rounded-xl border border-gray-300/60 bg-white/60 dark:border-gray-700/60 dark:bg-gray-900/50 md:block"
        />
      ))}

      <div className="absolute right-6 top-6 z-10">
        <Button
          variant="outline"
          size="sm"
          onClick={toggle}
          className="h-9 w-9 rounded-full p-0"
          aria-label={dark ? NAV_LABELS.themeLight : NAV_LABELS.themeDark}
          title={dark ? NAV_LABELS.themeLight : NAV_LABELS.themeDark}
        >
          {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>

      <main className="tc-animate-enter relative z-10 w-full max-w-[380px]">
        <div className="rounded-2xl border border-gray-200/90 bg-white/90 p-7 shadow-card backdrop-blur-md dark:border-gray-800 dark:bg-gray-900/85 sm:p-8">
          <div className="mb-7 flex flex-col items-center text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-900 text-sm font-bold tracking-tighter text-white shadow-subtle dark:bg-gray-100 dark:text-gray-950">
              TC
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-gray-950 dark:text-gray-50">
              {PAGE_TEXT.loginTitle}
            </h1>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="login-username" className="mb-2 block text-xs font-medium text-gray-600 dark:text-gray-300">
                {PAGE_TEXT.loginUsernameLabel}
              </Label>
              <Input
                id="login-username"
                autoComplete="username"
                placeholder={PAGE_TEXT.usernamePlaceholder}
                value={username}
                onChange={event => setUsername(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter') void handleLogin()
                }}
              />
            </div>

            <div>
              <Label htmlFor="login-password" className="mb-2 block text-xs font-medium text-gray-600 dark:text-gray-300">
                {PAGE_TEXT.loginPasswordLabel}
              </Label>
              <div className="relative">
                <Input
                  id="login-password"
                  autoComplete="current-password"
                  placeholder={PAGE_TEXT.passwordPlaceholder}
                  type={passwordVisible ? 'text' : 'password'}
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter') void handleLogin()
                  }}
                  className="pr-11"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-1 top-1 h-8 w-8 p-0 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                  aria-label={passwordVisible ? PAGE_TEXT.hidePassword : PAGE_TEXT.showPassword}
                  onClick={() => setPasswordVisible(current => !current)}
                >
                  {passwordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <Button
              size="lg"
              className="mt-2 w-full"
              onClick={() => { void handleLogin() }}
              disabled={loading}
            >
              {loading ? PAGE_TEXT.loading : PAGE_TEXT.loginButton}
            </Button>
          </div>

          <p className="mt-5 text-center text-xs text-gray-400 dark:text-gray-500">
            {PAGE_TEXT.loginHelp}
          </p>
        </div>
      </main>
    </div>
  )
}

export default LoginPage
