import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { ApiError } from '@/services/apiClient'
import * as exitService from '@/services/exitService'
import { findA11yViolations, makePassCheck, makeUser, page, renderRoute } from '@/test/utils'

const guard = makeUser('GATE_SECURITY')

async function typeCode(code: string) {
  await userEvent.type(await screen.findByLabelText('Or type the code'), code)
  await userEvent.click(screen.getByRole('button', { name: 'Check' }))
}

describe('verify a pass', () => {
  it('verifies a typed code and records the exit as a manual entry', async () => {
    const verify = vi.spyOn(exitService, 'verifyPass').mockResolvedValue(makePassCheck())
    const record = vi.spyOn(exitService, 'recordMovement').mockResolvedValue({
      id: 1,
      direction: 'EXIT',
      direction_label: 'Exit',
      method: 'MANUAL',
      recorded_at: new Date().toISOString(),
      short_code: 'ACD-234',
      student_name: 'Ayesha Khan',
      registration_no: '2026001',
      is_late: false,
    })
    renderRoute('/security/verify', { user: guard })

    await typeCode('acd 234')
    expect(verify).toHaveBeenCalledWith('acd 234')
    expect(await screen.findByRole('heading', { name: 'Allow exit' })).toBeInTheDocument()
    expect(screen.getByText('2026001')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Record exit' }))
    expect(record).toHaveBeenCalledWith('ACD-234', 'EXIT', 'MANUAL')
    expect(await screen.findByText('Exit recorded')).toBeInTheDocument()
    expect(screen.getByLabelText('Or type the code')).toHaveValue('')
  })

  it('offers a return for a student who is out, and flags lateness', async () => {
    vi.spyOn(exitService, 'verifyPass').mockResolvedValue(
      makePassCheck({ status: 'EXITED', allowed_action: 'RETURN', is_overdue: true, exited_at: new Date().toISOString() }),
    )
    renderRoute('/security/verify', { user: guard })
    await typeCode('ACD-234')
    expect(await screen.findByRole('heading', { name: 'Allow return' })).toBeInTheDocument()
    expect(screen.getByText(/Late: expected back/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Record return' })).toBeInTheDocument()
  })

  it('says do not allow for a blocked pass, with no record button', async () => {
    vi.spyOn(exitService, 'verifyPass').mockResolvedValue(
      makePassCheck({
        status: 'EXPIRED',
        allowed_action: null,
        blocked: { code: 'pass_expired', message: 'This pass has expired.' },
      }),
    )
    const record = vi.spyOn(exitService, 'recordMovement')
    renderRoute('/security/verify', { user: guard })
    await typeCode('ACD-234')
    expect(await screen.findByRole('heading', { name: 'Do not allow' })).toBeInTheDocument()
    expect(screen.getByText('This pass has expired.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Record/ })).not.toBeInTheDocument()
    expect(record).not.toHaveBeenCalled()
  })

  it('says do not allow for an altered or unknown code', async () => {
    vi.spyOn(exitService, 'verifyPass').mockRejectedValue(
      new ApiError('This QR code is not a valid gate pass or has been altered.', 409, 'invalid_pass'),
    )
    renderRoute('/security/verify', { user: guard })
    await typeCode('tampered:payload')
    expect(await screen.findByRole('alert')).toHaveTextContent('has been altered')
  })

  it('shows a refusal from the server when recording, e.g. a duplicate scan', async () => {
    vi.spyOn(exitService, 'verifyPass').mockResolvedValue(makePassCheck())
    vi.spyOn(exitService, 'recordMovement').mockRejectedValue(
      new ApiError('The student is already recorded as out.', 409, 'already_exited'),
    )
    renderRoute('/security/verify', { user: guard })
    await typeCode('ACD-234')
    await userEvent.click(await screen.findByRole('button', { name: 'Record exit' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('already recorded as out')
  })

  it('never shows the trip reason', async () => {
    vi.spyOn(exitService, 'verifyPass').mockResolvedValue(makePassCheck())
    renderRoute('/security/verify', { user: guard })
    await typeCode('ACD-234')
    await screen.findByRole('heading', { name: 'Allow exit' })
    expect(screen.queryByText(/reason/i)).not.toBeInTheDocument()
  })

  it('has no detectable accessibility violations', async () => {
    vi.spyOn(exitService, 'verifyPass').mockResolvedValue(makePassCheck())
    const { container } = renderRoute('/security/verify', { user: guard })
    await typeCode('ACD-234')
    await screen.findByRole('heading', { name: 'Allow exit' })
    expect(await findA11yViolations(container)).toEqual([])
  })
})

describe('movement log', () => {
  it('lists recent movements', async () => {
    vi.spyOn(exitService, 'listMovements').mockResolvedValue(
      page([
        {
          id: 1,
          direction: 'EXIT',
          direction_label: 'Exit',
          method: 'SCAN',
          recorded_at: new Date().toISOString(),
          short_code: 'ACD-234',
          student_name: 'Sana Iqbal',
          registration_no: '2026004',
        },
      ]),
    )
    renderRoute('/security/log', { user: guard })
    expect(await screen.findByRole('cell', { name: /Sana Iqbal/ })).toBeInTheDocument()
    expect(screen.getByText('QR scan')).toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    renderRoute('/security/log', { user: guard })
    expect(await screen.findByText('Quiet so far')).toBeInTheDocument()
  })
})
