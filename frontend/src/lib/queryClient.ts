import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/services/apiClient'

/**
 * One cache per app (and a fresh one per test). Client errors (4xx) are not
 * retried: they won't fix themselves. Network blips get one retry.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        refetchOnWindowFocus: true,
        retry: (failureCount, error) =>
          !(error instanceof ApiError && error.status !== null && error.status < 500) && failureCount < 1,
      },
      mutations: { retry: false },
    },
  })
}
