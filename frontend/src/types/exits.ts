/** Shapes of the Phase 5 exit assistance API (docs/api/README.md). */

export type ExitStatus =
  | 'PENDING_GUARDIAN'
  | 'PENDING_WARDEN'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED'

export type PassStatus = 'ACTIVE' | 'EXITED' | 'RETURNED' | 'EXPIRED' | 'REVOKED'
export type ConfirmationStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'EXPIRED'
export type Direction = 'EXIT' | 'RETURN'

export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface ExitRequest {
  id: number
  student: { id: number; full_name: string; registration_no: string; room_no: string; hostel: string }
  reason: string
  destination: string
  departure_time: string
  expected_return_time: string
  status: ExitStatus
  status_label: string
  requires_guardian_confirmation: boolean
  guardian_reasons: string[]
  guardian_confirmation: {
    status: ConfirmationStatus
    relation: string
    responded_at: string | null
    expires_at: string
  } | null
  reviewed_by: { id: number; full_name: string; role: string } | null
  reviewed_at: string | null
  warden_remarks: string
  gate_pass: {
    status: PassStatus
    status_label: string
    valid_from: string
    valid_until: string
    exited_at: string | null
    returned_at: string | null
  } | null
  is_overdue: boolean
  created_at: string
}

export interface NewExitRequest {
  reason: string
  destination: string
  departure_time: string
  expected_return_time: string
}

export interface ExitDecision {
  decision: 'APPROVE' | 'REJECT'
  remarks: string
  override_guardian: boolean
}

export interface GatePass {
  short_code: string
  qr_payload: string
  valid_from: string
  valid_until: string
  status: PassStatus
  status_label: string
}

export interface ExitListFilters {
  status?: ExitStatus[]
  out?: boolean
  q?: string
  page?: number
}

export interface GuardianLinkInfo {
  student_first_name: string
  hostel: string
  destination: string
  departure_time: string
  expected_return_time: string
  status: ConfirmationStatus
  expires_at: string
  can_respond: boolean
}

export interface PassCheck {
  short_code: string
  status: PassStatus
  status_label: string
  valid_from: string
  valid_until: string
  student: { full_name: string; registration_no: string; hostel: string }
  destination: string
  departure_time: string
  expected_return_time: string
  exited_at: string | null
  returned_at: string | null
  is_overdue: boolean
  allowed_action: Direction | null
  blocked: { code: string; message: string } | null
}

export interface Movement {
  id: number
  direction: Direction
  direction_label: string
  method: 'SCAN' | 'MANUAL'
  recorded_at: string
  short_code: string
  student_name: string
  registration_no: string
  is_late?: boolean
}
