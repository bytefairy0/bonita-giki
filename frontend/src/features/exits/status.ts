import type { ExitRequest, ExitStatus, PassStatus } from '@/types/exits'

type Tone = 'pink' | 'yellow' | 'sand' | 'default' | 'destructive' | 'outline'

export const exitStatusMeta: Record<ExitStatus, { label: string; tone: Tone; hint: string }> = {
  PENDING_GUARDIAN: {
    label: 'Waiting for guardian',
    tone: 'yellow',
    hint: 'We sent your guardian a confirmation link. The warden decides after they answer.',
  },
  PENDING_WARDEN: { label: 'Waiting for warden', tone: 'yellow', hint: 'Your warden will review it soon.' },
  APPROVED: { label: 'Approved', tone: 'pink', hint: 'Show your gate pass at the gate.' },
  REJECTED: { label: 'Rejected', tone: 'destructive', hint: 'See the warden’s remarks below.' },
  CANCELLED: { label: 'Cancelled', tone: 'outline', hint: 'This request was cancelled.' },
  COMPLETED: { label: 'Completed', tone: 'sand', hint: 'You left and came back. All done.' },
}

export const passStatusMeta: Record<PassStatus, { label: string; tone: Tone }> = {
  ACTIVE: { label: 'Ready to use', tone: 'pink' },
  EXITED: { label: 'You are out', tone: 'yellow' },
  RETURNED: { label: 'Returned', tone: 'sand' },
  EXPIRED: { label: 'Expired', tone: 'outline' },
  REVOKED: { label: 'Cancelled', tone: 'outline' },
}

/** One status a person can scan quickly, combining request and pass state. */
export function displayStatus(request: ExitRequest): { label: string; tone: Tone } {
  if (request.is_overdue) return { label: 'Overdue', tone: 'destructive' }
  if (request.status === 'APPROVED' && request.gate_pass) {
    const pass = request.gate_pass.status
    if (pass === 'EXITED') return { label: 'Out now', tone: 'yellow' }
    if (pass === 'EXPIRED') return { label: 'Pass expired', tone: 'outline' }
  }
  return exitStatusMeta[request.status]
}

export const canCancel = (request: ExitRequest) =>
  request.status === 'PENDING_GUARDIAN' ||
  request.status === 'PENDING_WARDEN' ||
  (request.status === 'APPROVED' && request.gate_pass?.status === 'ACTIVE')

/** A pass the student can show at the gate right now (or soon). */
export const hasUsablePass = (request: ExitRequest) =>
  request.status === 'APPROVED' && (request.gate_pass?.status === 'ACTIVE' || request.gate_pass?.status === 'EXITED')
