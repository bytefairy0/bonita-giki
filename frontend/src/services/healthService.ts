import type { HealthResponse } from '@/types/api'
import { apiClient, toApiError } from './apiClient'

export async function fetchHealth(): Promise<HealthResponse> {
  try {
    const { data } = await apiClient.get<HealthResponse>('/health/')
    return data
  } catch (error) {
    throw toApiError(error)
  }
}
