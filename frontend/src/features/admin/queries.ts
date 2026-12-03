import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as support from '@/services/supportService'

export const emergencyNoticeKey = ['emergency-notice'] as const

export const useEmergencyNotice = () =>
  useQuery({ queryKey: emergencyNoticeKey, queryFn: support.getEmergencyNotice, staleTime: 5 * 60_000, retry: false })

export function useUpdateEmergencyNotice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { title: string; body: string }) => support.updateEmergencyNotice(body),
    onSuccess: (notice) => queryClient.setQueryData(emergencyNoticeKey, notice),
  })
}

export const useAdminStats = () => useQuery({ queryKey: ['manage', 'stats'], queryFn: support.getAdminStats })

/** Each fetch is audited on the server, so don't refetch on focus. */
export const useAuditLog = (filters: { action: string; actor: string; page: number }) =>
  useQuery({
    queryKey: ['manage', 'audit', filters],
    queryFn: () => support.listAuditLog(filters),
    refetchOnWindowFocus: false,
    staleTime: 60_000,
    placeholderData: (previous) => previous,
  })
