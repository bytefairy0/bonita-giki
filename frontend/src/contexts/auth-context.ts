import { createContext } from 'react'
import type { CurrentUser, LoginCredentials } from '@/types/auth'

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'error'

export interface AuthContextValue {
  status: AuthStatus
  user: CurrentUser | null
  /** Set when the session ended on its own (expired / signed out elsewhere). */
  sessionExpired: boolean
  login: (credentials: LoginCredentials) => Promise<CurrentUser>
  logout: () => Promise<void>
  /** Re-check the session with the server (e.g. after a network error). */
  refresh: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
