import type {
  ExitDecision,
  ExitListFilters,
  ExitRequest,
  GatePass,
  GuardianLinkInfo,
  Movement,
  NewExitRequest,
  Paginated,
  PassCheck,
  Direction,
} from '@/types/exits'
import { apiClient, toApiError } from './apiClient'

/** Run a request and convert any failure into an ApiError. */
async function call<T>(request: Promise<{ data: T }>): Promise<T> {
  try {
    return (await request).data
  } catch (error) {
    throw toApiError(error)
  }
}

// --- students and wardens ------------------------------------------------

export function listExitRequests(filters: ExitListFilters = {}) {
  const params: Record<string, string> = {}
  if (filters.status?.length) params.status = filters.status.join(',')
  if (filters.out) params.out = 'true'
  if (filters.q?.trim()) params.q = filters.q.trim()
  if (filters.page && filters.page > 1) params.page = String(filters.page)
  return call(apiClient.get<Paginated<ExitRequest>>('/exit-requests/', { params }))
}

export const getExitRequest = (id: number) => call(apiClient.get<ExitRequest>(`/exit-requests/${id}/`))

export const submitExitRequest = (body: NewExitRequest) =>
  call(apiClient.post<ExitRequest>('/exit-requests/', body))

export const cancelExitRequest = (id: number) =>
  call(apiClient.post<ExitRequest>(`/exit-requests/${id}/cancel/`))

export const decideExitRequest = (id: number, body: ExitDecision) =>
  call(apiClient.post<ExitRequest>(`/exit-requests/${id}/decision/`, body))

export const getGatePass = (id: number) => call(apiClient.get<GatePass>(`/exit-requests/${id}/gate-pass/`))

// --- guardians (public link) ---------------------------------------------

export const getGuardianLink = (token: string) =>
  call(apiClient.get<GuardianLinkInfo>(`/guardian-confirmations/${encodeURIComponent(token)}/`))

export const answerGuardianLink = (token: string, decision: 'CONFIRM' | 'DECLINE') =>
  call(
    apiClient.post<{ status: string }>(`/guardian-confirmations/${encodeURIComponent(token)}/`, { decision }),
  )

// --- gate security ---------------------------------------------------------

export const verifyPass = (code: string) => call(apiClient.post<PassCheck>('/gate-passes/verify/', { code }))

export const recordMovement = (shortCode: string, direction: Direction, method: 'SCAN' | 'MANUAL') =>
  call(
    apiClient.post<Movement>(
      `/gate-passes/${encodeURIComponent(shortCode)}/${direction === 'EXIT' ? 'exit' : 'return'}/`,
      { method },
    ),
  )

export const listMovements = () => call(apiClient.get<Paginated<Movement>>('/gate-passes/movements/'))
