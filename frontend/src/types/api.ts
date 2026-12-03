/** Error envelope returned by every failing API call (backend core/exceptions.py). */
export interface ApiErrorBody {
  error: {
    code: string
    message: string
    fields?: Record<string, string[]>
  }
}

/** GET /api/health/ */
export interface HealthResponse {
  status: 'ok' | 'degraded'
  database: 'ok' | 'unavailable'
}
