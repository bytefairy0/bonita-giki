import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as healthcare from '@/services/healthcareService'
import type { AppointmentFilters } from '@/services/healthcareService'
import type { AppointmentDecision, AvailabilitySlot, NewAppointment } from '@/types/healthcare'

export const healthKeys = {
  doctors: ['doctors'] as const,
  doctor: (id: number) => ['doctors', id] as const,
  me: ['doctors', 'me'] as const,
  appointments: ['appointments'] as const,
  appointmentList: (filters: AppointmentFilters) => ['appointments', 'list', filters] as const,
  appointment: (id: number) => ['appointments', 'detail', id] as const,
  alerts: (openOnly: boolean) => ['curfew-alerts', openOnly] as const,
}

export const useDoctors = () => useQuery({ queryKey: healthKeys.doctors, queryFn: () => healthcare.listDoctors() })

export const useDoctor = (id: number) =>
  useQuery({ queryKey: healthKeys.doctor(id), queryFn: () => healthcare.getDoctor(id), enabled: id > 0 })

export const useMyDoctorProfile = () => useQuery({ queryKey: healthKeys.me, queryFn: healthcare.getMyDoctorProfile })

export const useAppointments = (filters: AppointmentFilters = {}) =>
  useQuery({
    queryKey: healthKeys.appointmentList(filters),
    queryFn: () => healthcare.listAppointments(filters),
    placeholderData: (previous) => previous,
  })

export const useAppointment = (id: number) =>
  useQuery({
    queryKey: healthKeys.appointment(id),
    queryFn: () => healthcare.getAppointment(id),
    enabled: Number.isInteger(id) && id > 0,
  })

function useAppointmentMutation<TArgs>(fn: (args: TArgs) => ReturnType<typeof healthcare.getAppointment>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (updated) => {
      queryClient.setQueryData(healthKeys.appointment(updated.id), updated)
      void queryClient.invalidateQueries({ queryKey: healthKeys.appointments })
    },
  })
}

export const useRequestAppointment = () =>
  useAppointmentMutation((body: NewAppointment) => healthcare.requestAppointment(body))

export const useCancelAppointment = () => useAppointmentMutation((id: number) => healthcare.cancelAppointment(id))

export const useDecideAppointment = () =>
  useAppointmentMutation(({ id, decision, response }: { id: number; decision: AppointmentDecision; response: string }) =>
    healthcare.decideAppointment(id, decision, response),
  )

/** Doctor's own profile changes refresh the directory too. */
function useDoctorMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: healthKeys.doctors }),
  })
}

export const useSetAvailableNow = () => useDoctorMutation((value: boolean) => healthcare.setAvailableNow(value))

export const useSaveAvailability = () => useDoctorMutation((slots: AvailabilitySlot[]) => healthcare.saveAvailability(slots))

export const useCurfewAlerts = (openOnly = false) =>
  useQuery({
    queryKey: healthKeys.alerts(openOnly),
    queryFn: () => healthcare.listCurfewAlerts(openOnly),
    refetchInterval: 60_000,
  })

export function useAcknowledgeAlert() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => healthcare.acknowledgeCurfewAlert(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['curfew-alerts'] }),
  })
}
