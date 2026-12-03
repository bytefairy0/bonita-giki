import { formatDateTime } from '@/lib/format'
import type { ExitRequest } from '@/types/exits'

export type StepState = 'done' | 'current' | 'failed' | 'todo'
export interface Step {
  title: string
  detail?: string
  state: StepState
}

/** Where the request is in its journey, as an ordered list of steps. */
export function buildSteps(request: ExitRequest): Step[] {
  const { status, gate_pass: pass, guardian_confirmation: guardian } = request
  const closed = status === 'CANCELLED' || status === 'REJECTED'
  const steps: Step[] = [{ title: 'Request sent', detail: formatDateTime(request.created_at), state: 'done' }]

  if (request.requires_guardian_confirmation) {
    const answer = guardian?.status
    steps.push({
      title: 'Guardian confirmation',
      detail:
        answer === 'CONFIRMED'
          ? `Confirmed by ${guardian?.relation.toLowerCase()}`
          : answer === 'DECLINED'
            ? `Declined by ${guardian?.relation.toLowerCase()}`
            : answer === 'EXPIRED'
              ? 'No answer (link closed)'
              : guardian
                ? `Waiting for ${guardian.relation.toLowerCase()}`
                : 'No guardian on file: the warden will check',
      state:
        answer === 'CONFIRMED' ? 'done' : answer === 'DECLINED' ? 'failed' : status === 'PENDING_GUARDIAN' ? 'current' : closed || answer === 'EXPIRED' ? 'todo' : 'done',
    })
  }

  steps.push({
    title: 'Warden decision',
    detail:
      status === 'APPROVED' || status === 'COMPLETED'
        ? `Approved by ${request.reviewed_by?.full_name ?? 'warden'}`
        : status === 'REJECTED'
          ? `Rejected by ${request.reviewed_by?.full_name ?? 'warden'}`
          : status === 'CANCELLED'
            ? 'Cancelled before a decision'
            : undefined,
    state:
      status === 'APPROVED' || status === 'COMPLETED' ? 'done' : status === 'REJECTED' ? 'failed' : status === 'PENDING_WARDEN' ? 'current' : 'todo',
  })

  if (!closed || pass) {
    steps.push({
      title: 'Left campus',
      detail: pass?.exited_at ? formatDateTime(pass.exited_at) : undefined,
      state: pass?.exited_at ? 'done' : status === 'APPROVED' && pass?.status === 'ACTIVE' ? 'current' : 'todo',
    })
    steps.push({
      title: 'Back on campus',
      detail: pass?.returned_at ? formatDateTime(pass.returned_at) : request.is_overdue ? 'Overdue' : undefined,
      state: pass?.returned_at ? 'done' : request.is_overdue ? 'failed' : pass?.status === 'EXITED' ? 'current' : 'todo',
    })
  }
  return steps
}

