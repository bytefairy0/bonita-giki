/** Shapes of the Phase 6 healthcare API (docs/api/README.md). */

export type AppointmentStatus = 'REQUESTED' | 'ACCEPTED' | 'DEFERRED' | 'REDIRECTED' | 'CANCELLED'
export type AppointmentDecision = 'ACCEPT' | 'DEFER' | 'REDIRECT'

export interface AvailabilitySlot {
  id?: number
  day_of_week: number // 0 = Monday … 6 = Sunday
  day_name?: string
  start_time: string // "HH:MM" or "HH:MM:SS"
  end_time: string
}

export interface Doctor {
  id: number
  name: string
  specialty: string
  is_available_now: boolean
  on_duty_now: boolean
  availability_slots: AvailabilitySlot[]
}

export interface Appointment {
  id: number
  student: { id: number; full_name: string; registration_no: string; hostel: string; room_no: string }
  doctor: { id: number; name: string; specialty: string }
  reason: string
  preferred_time: string
  is_after_curfew: boolean
  status: AppointmentStatus
  status_label: string
  doctor_response: string
  responded_at: string | null
  created_at: string
}

export interface NewAppointment {
  doctor_id: number
  reason: string
  preferred_time: string
}

export interface CurfewAlert {
  id: number
  student_name: string
  registration_no: string
  room_no: string
  visit_time: string
  created_at: string
  acknowledged_at: string | null
  is_acknowledged: boolean
  visit_cancelled: boolean
}
