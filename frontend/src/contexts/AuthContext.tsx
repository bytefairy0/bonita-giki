import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { setUnauthenticatedHandler } from '@/services/apiClient'
import * as authService from '@/services/authService'
import type { CurrentUser, LoginCredentials } from '@/types/auth'
import { AuthContext, type AuthStatus } from './auth-context'

interface SessionResult {
  status: Exclude<AuthStatus, 'loading'>
  user: CurrentUser | null
}

/** Ask the server who is signed in (never throws). */
async function checkSession(): Promise<SessionResult> {
  try {
    await authService.ensureCsrfCookie()
    const user = await authService.fetchCurrentUser()
    return { status: user ? 'authenticated' : 'anonymous', user }
  } catch {
    return { status: 'error', user: null }
  }
}

/**
 * Holds the signed-in user. The server session (HttpOnly cookie) is the source
 * of truth; nothing about the user is kept in browser storage.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [sessionExpired, setSessionExpired] = useState(false)
  // Cached API data belongs to one user: drop it whenever the user changes.
  const queryClient = useQueryClient()

  const applySession = useCallback((result: SessionResult) => {
    setUser(result.user)
    setStatus(result.status)
  }, [])

  const refresh = useCallback(async () => {
    setStatus('loading')
    applySession(await checkSession())
  }, [applySession])

  // Initial status is already 'loading': wait for the server, then apply its answer
  // unless the provider unmounted meanwhile.
  useEffect(() => {
    let active = true
    checkSession().then((result) => active && applySession(result))
    return () => {
      active = false
    }
  }, [applySession])

  useEffect(() => {
    setUnauthenticatedHandler(() => {
      queryClient.clear()
      setUser(null)
      setStatus('anonymous')
      setSessionExpired(true)
    })
    return () => setUnauthenticatedHandler(null)
  }, [queryClient])

  const login = useCallback(async (credentials: LoginCredentials) => {
    const signedIn = await authService.login(credentials)
    queryClient.clear()
    setUser(signedIn)
    setStatus('authenticated')
    setSessionExpired(false)
    return signedIn
  }, [queryClient])

  const logout = useCallback(async () => {
    await authService.logout()
    queryClient.clear()
    setUser(null)
    setStatus('anonymous')
    setSessionExpired(false)
    // Django rotates the CSRF token on sign-in/out; fetch a fresh one for the next login.
    await authService.ensureCsrfCookie().catch(() => undefined)
  }, [queryClient])

  const value = useMemo(
    () => ({ status, user, sessionExpired, login, logout, refresh }),
    [status, user, sessionExpired, login, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
