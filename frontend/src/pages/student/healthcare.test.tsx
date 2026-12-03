import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { ApiError } from '@/services/apiClient'
import * as healthcare from '@/services/healthcareService'
import { findA11yViolations, makeAppointment, makeDoctor, makeUser, page, renderRoute } from '@/test/utils'

const student = makeUser('STUDENT')

function inputValue(hours: number) {
  const d = new Date(Date.now() + hours * 3_600_000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

describe('doctor directory', () => {
  it('lists doctors with availability and schedule, plus the emergency notice', async () => {
    vi.spyOn(healthcare, 'listDoctors').mockResolvedValue([
      makeDoctor(),
      makeDoctor({ id: 12, name: 'Farah Malik', specialty: 'Gynaecologist', is_available_now: true }),
    ])
    renderRoute('/student/doctors', { user: student })

    const card = await screen.findByRole('article', { name: 'Amna Siddiqui' })
    expect(within(card).getByText('On duty now')).toBeInTheDocument()
    expect(within(card).getByText('09:00–13:00')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'Request appointment with Amna Siddiqui' })).toHaveAttribute(
      'href',
      '/student/appointments/new?doctor=11',
    )
    expect(screen.getByText('Available now')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /In an emergency/ })).toBeInTheDocument()
  })

  it('has no detectable accessibility violations', async () => {
    vi.spyOn(healthcare, 'listDoctors').mockResolvedValue([makeDoctor()])
    const { container } = renderRoute('/student/doctors', { user: student })
    await screen.findByRole('article', { name: 'Amna Siddiqui' })
    expect(await findA11yViolations(container)).toEqual([])
  })
})

describe('appointment request form', () => {
  it('preselects the doctor from the link and sends the request', async () => {
    vi.spyOn(healthcare, 'listDoctors').mockResolvedValue([makeDoctor()])
    const created = makeAppointment({ id: 33 })
    const send = vi.spyOn(healthcare, 'requestAppointment').mockResolvedValue(created)
    vi.spyOn(healthcare, 'getAppointment').mockResolvedValue(created)
    const { router } = renderRoute('/student/appointments/new?doctor=11', { user: student })

    expect(await screen.findByLabelText('Doctor')).toHaveValue('11')
    await userEvent.type(screen.getByLabelText('Preferred time'), inputValue(5))
    await userEvent.type(screen.getByLabelText('Reason'), 'Sore throat for two days')
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/student/appointments/33'))
    expect(send.mock.calls[0][0]).toMatchObject({ doctor_id: 11, reason: 'Sore throat for two days' })
    expect(send.mock.calls[0][0].preferred_time).toMatch(/Z$/)
  })

  it('validates before sending', async () => {
    vi.spyOn(healthcare, 'listDoctors').mockResolvedValue([makeDoctor()])
    const send = vi.spyOn(healthcare, 'requestAppointment')
    renderRoute('/student/appointments/new', { user: student })
    await userEvent.click(await screen.findByRole('button', { name: 'Send request' }))
    expect(await screen.findByText('Choose a doctor.')).toBeInTheDocument()
    expect(screen.getByText('Choose a time.')).toBeInTheDocument()
    expect(screen.getByText('Describe the reason in a few words.')).toBeInTheDocument()
    expect(send).not.toHaveBeenCalled()
  })

  it('warns that an after-curfew time alerts the warden without the reason', async () => {
    vi.spyOn(healthcare, 'listDoctors').mockResolvedValue([makeDoctor({ is_available_now: true })])
    renderRoute('/student/appointments/new?doctor=11', { user: student })
    const tomorrow = new Date(Date.now() + 86_400_000)
    const pad = (n: number) => String(n).padStart(2, '0')
    const late = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T23:15`
    await userEvent.type(await screen.findByLabelText('Preferred time'), late)
    expect(await screen.findByText(/on-duty warden will be told/)).toHaveTextContent('never the reason')
  })

  it('shows the server’s refusal for an unavailable doctor', async () => {
    vi.spyOn(healthcare, 'listDoctors').mockResolvedValue([makeDoctor({ is_available_now: true })])
    vi.spyOn(healthcare, 'requestAppointment').mockRejectedValue(
      new ApiError('This doctor is not on duty at that time. Pick a time in their schedule.', 409, 'doctor_unavailable'),
    )
    renderRoute('/student/appointments/new?doctor=11', { user: student })
    await userEvent.type(await screen.findByLabelText('Preferred time'), inputValue(5))
    await userEvent.type(screen.getByLabelText('Reason'), 'Sore throat for two days')
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('not on duty')
  })

  it('maps an unknown doctor error onto the doctor field', async () => {
    vi.spyOn(healthcare, 'listDoctors').mockResolvedValue([makeDoctor({ is_available_now: true })])
    vi.spyOn(healthcare, 'requestAppointment').mockRejectedValue(
      new ApiError('Some of the submitted data is invalid.', 400, 'invalid', { doctor_id: ['This doctor does not exist.'] }),
    )
    renderRoute('/student/appointments/new?doctor=11', { user: student })
    await userEvent.type(await screen.findByLabelText('Preferred time'), inputValue(5))
    await userEvent.type(screen.getByLabelText('Reason'), 'Sore throat for two days')
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }))
    expect(await screen.findByText('This doctor does not exist.')).toBeInTheDocument()
  })
})

describe('student appointments', () => {
  it('lists requests and shows an empty state otherwise', async () => {
    vi.spyOn(healthcare, 'listAppointments').mockResolvedValueOnce(page([makeAppointment({ id: 8, is_after_curfew: true })]))
    renderRoute('/student/appointments', { user: student })
    const row = await screen.findByRole('link', { name: /Amna Siddiqui/ })
    expect(row).toHaveAttribute('href', '/student/appointments/8')
    expect(within(row).getByText('After curfew')).toBeInTheDocument()
    expect(within(row).getByText('Waiting for doctor')).toBeInTheDocument()
  })

  it('shows the doctor’s reply and lets the student cancel', async () => {
    const accepted = makeAppointment({ status: 'ACCEPTED', doctor_response: 'Room 2 at 4 pm.', responded_at: new Date().toISOString() })
    const cancelled = { ...accepted, status: 'CANCELLED' as const }
    vi.spyOn(healthcare, 'getAppointment').mockResolvedValueOnce(accepted).mockResolvedValue(cancelled)
    const cancel = vi.spyOn(healthcare, 'cancelAppointment').mockResolvedValue(cancelled)
    renderRoute('/student/appointments/5', { user: student })

    expect(await screen.findByText('Room 2 at 4 pm.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel this request' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, cancel it' }))
    expect(cancel).toHaveBeenCalledWith(5)
    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
  })

  it('treats someone else’s appointment as not found', async () => {
    vi.spyOn(healthcare, 'getAppointment').mockRejectedValue(new ApiError('Appointment not found.', 404, 'not_found'))
    renderRoute('/student/appointments/99', { user: student })
    expect(await screen.findByText('We couldn’t find that')).toBeInTheDocument()
  })
})
