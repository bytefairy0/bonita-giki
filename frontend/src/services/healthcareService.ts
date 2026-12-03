import type { Paginated } from '@/types/exits'
import type {
  Appointment,
  AppointmentDecision,
  AppointmentStatus,
  AvailabilitySlot,
  CurfewAlert,
  Doctor,
  NewAppointment,
} from '@/types/healthcare'
import { apiClient, toApiError } from './apiClient'

async function call<T>(request: Promise<{ data: T }>): Promise<T> {
  try {
    return (await request).data
  } catch (error) {
    throw toApiError(error)
  }
}

// --- directory and availability -------------------------------------------

export const listDoctors = (filters: { available?: boolean } = {}) =>
  call(apiClient.get<Doctor[]>('/doctors/', { params: filters.available ? { available: 'true' } : {} }))

export const getDoctor = (id: number) => call(apiClient.get<Doctor>(`/doctors/${id}/`))

export const getMyDoctorProfile = () => call(apiClient.get<Doctor>('/doctors/me/'))

export const setAvailableNow = (isAvailableNow: boolean) =>
  call(apiClient.patch<Doctor>('/doctors/me/', { is_available_now: isAvailableNow }))

export const saveAvailability = (slots: AvailabilitySlot[]) =>
  call(apiClient.put<AvailabilitySlot[]>('/doctors/me/availability/', { slots }))

// --- appointments ------------------------------------------------------------

export interface AppointmentFilters {
  status?: AppointmentStatus[]
  afterCurfew?: boolean
}

export function listAppointments(filters: AppointmentFilters = {}) {
  const params: Record<string, string> = {}
  if (filters.status?.length) params.status = filters.status.join(',')
  if (filters.afterCurfew) params.after_curfew = 'true'
  return call(apiClient.get<Paginated<Appointment>>('/appointments/', { params }))
}

export const getAppointment = (id: number) => call(apiClient.get<Appointment>(`/appointments/${id}/`))

export const requestAppointment = (body: NewAppointment) => call(apiClient.post<Appointment>('/appointments/', body))

export const cancelAppointment = (id: number) => call(apiClient.post<Appointment>(`/appointments/${id}/cancel/`))

export const decideAppointment = (id: number, decision: AppointmentDecision, response: string) =>
  call(apiClient.post<Appointment>(`/appointments/${id}/decision/`, { decision, response }))

// --- wardens -----------------------------------------------------------------

export const listCurfewAlerts = (openOnly = false) =>
  call(apiClient.get<Paginated<CurfewAlert>>('/curfew-alerts/', { params: openOnly ? { open: 'true' } : {} }))

export const acknowledgeCurfewAlert = (id: number) =>
  call(apiClient.post<CurfewAlert>(`/curfew-alerts/${id}/acknowledge/`))
