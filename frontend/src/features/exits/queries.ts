import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as exitService from '@/services/exitService'
import type { ExitDecision, ExitListFilters, NewExitRequest } from '@/types/exits'

export const exitKeys = {
  all: ['exit-requests'] as const,
  list: (filters: ExitListFilters) => ['exit-requests', 'list', filters] as const,
  detail: (id: number) => ['exit-requests', 'detail', id] as const,
  pass: (id: number) => ['exit-requests', 'pass', id] as const,
}

export function useExitRequests(filters: ExitListFilters = {}) {
  return useQuery({
    queryKey: exitKeys.list(filters),
    queryFn: () => exitService.listExitRequests(filters),
    placeholderData: (previous) => previous,
  })
}

export function useExitRequest(id: number) {
  return useQuery({
    queryKey: exitKeys.detail(id),
    queryFn: () => exitService.getExitRequest(id),
    enabled: Number.isInteger(id) && id > 0,
  })
}

export function useGatePass(id: number, enabled: boolean) {
  return useQuery({
    queryKey: exitKeys.pass(id),
    queryFn: () => exitService.getGatePass(id),
    enabled,
  })
}

/** After any change, refresh every list and put the fresh object in the detail cache. */
function useExitMutation<TArgs>(fn: (args: TArgs) => ReturnType<typeof exitService.getExitRequest>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (updated) => {
      queryClient.setQueryData(exitKeys.detail(updated.id), updated)
      void queryClient.invalidateQueries({ queryKey: exitKeys.all })
    },
  })
}

export const useSubmitExitRequest = () => useExitMutation((body: NewExitRequest) => exitService.submitExitRequest(body))

export const useCancelExitRequest = () => useExitMutation((id: number) => exitService.cancelExitRequest(id))

export const useDecideExitRequest = () =>
  useExitMutation(({ id, ...body }: ExitDecision & { id: number }) => exitService.decideExitRequest(id, body))
