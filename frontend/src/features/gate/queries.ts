import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as exitService from '@/services/exitService'
import type { Direction } from '@/types/exits'

export const movementKeys = { recent: ['gate', 'movements'] as const }

export function useRecentMovements() {
  return useQuery({ queryKey: movementKeys.recent, queryFn: exitService.listMovements, refetchInterval: 30_000 })
}

export function useVerifyPass() {
  return useMutation({ mutationFn: (code: string) => exitService.verifyPass(code) })
}

export function useRecordMovement() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ shortCode, direction, method }: { shortCode: string; direction: Direction; method: 'SCAN' | 'MANUAL' }) =>
      exitService.recordMovement(shortCode, direction, method),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: movementKeys.recent }),
  })
}
