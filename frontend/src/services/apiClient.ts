import axios, { AxiosError } from 'axios'
import type { ApiErrorBody } from '@/types/api'

/**
 * Shared HTTP client for the Django REST API.
 *
 * - Same-origin requests (Vite proxies /api to Django in development).
 * - Session cookie auth: credentials are sent, no tokens in localStorage (D3).
 * - Django's CSRF cookie is echoed back in the X-CSRFToken header automatically.
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  withCredentials: true,
  xsrfCookieName: 'csrftoken',
  xsrfHeaderName: 'X-CSRFToken',
  headers: { Accept: 'application/json' },
  timeout: 15_000,
})

/*
 * Session expiry: when any request (other than the auth endpoints themselves)
 * comes back "not authenticated", notify the auth layer so it can send the
 * user to the sign-in page instead of showing broken screens.
 */
let onUnauthenticated: (() => void) | null = null

export function setUnauthenticatedHandler(handler: (() => void) | null) {
  onUnauthenticated = handler
}

apiClient.interceptors.response.use(undefined, (error: unknown) => {
  if (error instanceof AxiosError && error.response) {
    const body = error.response.data as Partial<ApiErrorBody> | undefined
    const url = error.config?.url ?? ''
    const isAuthEndpoint = url.startsWith('/auth/')
    if (!isAuthEndpoint && body?.error?.code === 'not_authenticated') onUnauthenticated?.()
  }
  return Promise.reject(error)
})

/** Normalised error every caller can rely on, whatever went wrong. */
export class ApiError extends Error {
  readonly status: number | null
  readonly code: string
  readonly fields?: Record<string, string[]>

  constructor(message: string, status: number | null, code: string, fields?: Record<string, string[]>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (error instanceof AxiosError) {
    const body = error.response?.data as Partial<ApiErrorBody> | undefined
    if (body?.error) {
      return new ApiError(body.error.message, error.response?.status ?? null, body.error.code, body.error.fields)
    }
    if (!error.response) {
      return new ApiError('Cannot reach the server. Check your connection.', null, 'network_error')
    }
    return new ApiError('Unexpected server response.', error.response.status, 'unexpected_response')
  }
  return new ApiError('Something went wrong.', null, 'unknown')
}
