/** Phase 7: notifications, emergency notice and administrator API shapes. */

export interface AppNotification {
  id: number
  kind: 'EXIT_STATUS' | 'GATE_PASS' | 'APPOINTMENT_STATUS' | 'CURFEW_ALERT' | 'SYSTEM'
  channel: 'IN_APP' | 'EMAIL_SIMULATED'
  title: string
  message: string
  link: string
  created_at: string
  read_at: string | null
  is_read: boolean
}

export interface EmergencyNoticeData {
  id: number
  title: string
  body: string
  updated_at: string
}

export interface AdminStats {
  generated_at: string
  users_by_role: Record<string, number>
  exit_requests_by_status: Record<string, number>
  students_out_now: number
  students_overdue: number
  appointments_by_status: Record<string, number>
  curfew_alerts_open: number
  audit_events_last_24h: number
}

export interface AuditEntry {
  id: number
  created_at: string
  actor: { id: number; email: string; role: string } | null
  action: string
  target_type: string
  target_id: string
  metadata: Record<string, unknown>
}
