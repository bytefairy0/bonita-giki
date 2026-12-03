import type { Paginated } from '@/types/exits'
import type { AdminStats, AppNotification, AuditEntry, EmergencyNoticeData } from '@/types/support'
import { apiClient, toApiError } from './apiClient'

async function call<T>(request: Promise<{ data: T }>): Promise<T> {
  try {
    return (await request).data
  } catch (error) {
    throw toApiError(error)
  }
}

// --- notifications -----------------------------------------------------------

export const listNotifications = (filters: { unread?: boolean; page?: number } = {}) => {
  const params: Record<string, string> = {}
  if (filters.unread) params.unread = 'true'
  if (filters.page && filters.page > 1) params.page = String(filters.page)
  return call(apiClient.get<Paginated<AppNotification>>('/notifications/', { params }))
}

export const getUnreadCount = () => call(apiClient.get<{ unread: number }>('/notifications/unread-count/'))

export const markNotificationRead = (id: number) => call(apiClient.post<AppNotification>(`/notifications/${id}/read/`))

export const markAllNotificationsRead = () => call(apiClient.post<{ marked_read: number }>('/notifications/read-all/'))

// --- emergency notice ------------------------------------------------------

export const getEmergencyNotice = () => call(apiClient.get<EmergencyNoticeData | null>('/emergency-notice/'))

export const updateEmergencyNotice = (body: { title: string; body: string }) =>
  call(apiClient.put<EmergencyNoticeData>('/emergency-notice/', body))

// --- administrator -----------------------------------------------------------

export const getAdminStats = () => call(apiClient.get<AdminStats>('/manage/stats/'))

export const listAuditLog = (filters: { action?: string; actor?: string; page?: number } = {}) => {
  const params: Record<string, string> = {}
  if (filters.action?.trim()) params.action = filters.action.trim()
  if (filters.actor?.trim()) params.actor = filters.actor.trim()
  if (filters.page && filters.page > 1) params.page = String(filters.page)
  return call(apiClient.get<Paginated<AuditEntry>>('/manage/audit-log/', { params }))
}
