import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as support from '@/services/supportService'

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (unread: boolean, page: number) => ['notifications', 'list', unread, page] as const,
  unread: ['notifications', 'unread'] as const,
}

/** Polled so the badge stays fresh while the app is open (no websockets in this prototype). */
export const useUnreadCount = () =>
  useQuery({ queryKey: notificationKeys.unread, queryFn: support.getUnreadCount, refetchInterval: 60_000 })

export const useNotifications = (unread: boolean, page: number) =>
  useQuery({
    queryKey: notificationKeys.list(unread, page),
    queryFn: () => support.listNotifications({ unread, page }),
    placeholderData: (previous) => previous,
  })

export function useMarkRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => support.markNotificationRead(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  })
}

export function useMarkAllRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => support.markAllNotificationsRead(),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  })
}
