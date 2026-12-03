import { makeExitRequest } from '@/test/utils'
import { buildSteps } from './timeline'
import { canCancel, displayStatus, hasUsablePass } from './status'

const states = (steps: ReturnType<typeof buildSteps>) => steps.map((s) => `${s.title}:${s.state}`)

describe('buildSteps', () => {
  it('daytime request waiting for the warden', () => {
    expect(states(buildSteps(makeExitRequest()))).toEqual([
      'Request sent:done',
      'Warden decision:current',
      'Left campus:todo',
      'Back on campus:todo',
    ])
  })

  it('includes the guardian step when required', () => {
    const request = makeExitRequest({
      status: 'PENDING_GUARDIAN',
      requires_guardian_confirmation: true,
      guardian_confirmation: { status: 'PENDING', relation: 'Mother', responded_at: null, expires_at: new Date().toISOString() },
    })
    const steps = buildSteps(request)
    expect(states(steps)[1]).toBe('Guardian confirmation:current')
    expect(steps[1].detail).toBe('Waiting for mother')
  })

  it('marks a declined guardian and a rejection as failed, and drops movement steps', () => {
    const request = makeExitRequest({
      status: 'REJECTED',
      requires_guardian_confirmation: true,
      guardian_confirmation: { status: 'DECLINED', relation: 'Father', responded_at: null, expires_at: new Date().toISOString() },
      reviewed_by: { id: 2, full_name: 'Warden Rose', role: 'WARDEN' },
    })
    expect(states(buildSteps(request))).toEqual([
      'Request sent:done',
      'Guardian confirmation:failed',
      'Warden decision:failed',
    ])
  })

  it('tracks a student who is out and overdue', () => {
    const request = makeExitRequest({
      status: 'APPROVED',
      is_overdue: true,
      gate_pass: {
        status: 'EXITED',
        status_label: 'Student is out',
        valid_from: new Date().toISOString(),
        valid_until: new Date().toISOString(),
        exited_at: new Date().toISOString(),
        returned_at: null,
      },
    })
    expect(states(buildSteps(request)).slice(-2)).toEqual(['Left campus:done', 'Back on campus:failed'])
    expect(displayStatus(request).label).toBe('Overdue')
  })
})

describe('status helpers', () => {
  const pass = (status: 'ACTIVE' | 'EXITED' | 'EXPIRED') => ({
    status,
    status_label: status,
    valid_from: '',
    valid_until: '',
    exited_at: null,
    returned_at: null,
  })

  it('allows cancelling only before leaving', () => {
    expect(canCancel(makeExitRequest())).toBe(true)
    expect(canCancel(makeExitRequest({ status: 'APPROVED', gate_pass: pass('ACTIVE') }))).toBe(true)
    expect(canCancel(makeExitRequest({ status: 'APPROVED', gate_pass: pass('EXITED') }))).toBe(false)
    expect(canCancel(makeExitRequest({ status: 'REJECTED' }))).toBe(false)
  })

  it('knows when a pass can be shown at the gate', () => {
    expect(hasUsablePass(makeExitRequest({ status: 'APPROVED', gate_pass: pass('ACTIVE') }))).toBe(true)
    expect(hasUsablePass(makeExitRequest({ status: 'APPROVED', gate_pass: pass('EXITED') }))).toBe(true)
    expect(hasUsablePass(makeExitRequest({ status: 'APPROVED', gate_pass: pass('EXPIRED') }))).toBe(false)
  })
})
