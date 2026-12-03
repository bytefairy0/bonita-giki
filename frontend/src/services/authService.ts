import type { CurrentUser, LoginCredentials } from '@/types/auth'
import { apiClient, ApiError, toApiError } from './apiClient'

/** Ask Django to set the CSRF cookie. Call once before any POST. */
export async function ensureCsrfCookie(): Promise<void> {
  try {
    await apiClient.get('/auth/csrf/')
  } catch (error) {
    throw toApiError(error)
  }
}

/** The signed-in user, or null when there is no valid session. */
export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  try {
    const { data } = await apiClient.get<CurrentUser>('/auth/me/')
    return data
  } catch (error) {
    const apiError = toApiError(error)
    if (apiError.status === 401 || apiError.status === 403) return null
    throw apiError
  }
}

export async function login(credentials: LoginCredentials): Promise<CurrentUser> {
  try {
    const { data } = await apiClient.post<CurrentUser>('/auth/login/', credentials)
    return data
  } catch (error) {
    throw toApiError(error)
  }
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post('/auth/logout/')
  } catch (error) {
    const apiError = toApiError(error)
    // Already signed out on the server: nothing left to do.
    if (apiError.status === 403 && apiError.code === 'not_authenticated') return
    throw apiError
  }
}

export { ApiError }
