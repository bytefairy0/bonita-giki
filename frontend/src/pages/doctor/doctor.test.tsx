import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { ApiError } from '@/services/apiClient'
import * as healthcare from '@/services/healthcareService'
import { findA11yViolations, makeAppointment, makeDoctor, makeUser, page, renderRoute } from '@/test/utils'

const doctorUser = makeUser('DOCTOR')

describe('doctor dashboard', () => {
  it('shows waiting counts and toggles "available now"', async () => {
    vi.spyOn(healthcare, 'listAppointments').mockImplementation(async (filters = {}) =>
      filters.afterCurfew ? page([makeAppointment()]) : page([makeAppointment(), makeAppointment({ id: 6 })]),
    )
    const toggle = vi.spyOn(healthcare, 'setAvailableNow').mockResolvedValue(makeDoctor({ is_available_now: true }))
    renderRoute('/doctor', { user: doctorUser })

    expect(await screen.findByRole('link', { name: /Waiting for your reply\s*2/ })).toHaveAttribute('href', '/doctor/requests')
    expect(await screen.findByRole('link', { name: /After curfew, waiting\s*1/ })).toBeInTheDocument()
    const sw = await screen.findByRole('switch', { name: /Available now: Off/ })
    await userEvent.click(sw)
    expect(toggle).toHaveBeenCalledWith(true)
    expect(await screen.findByRole('switch', { name: /Available now: On/ })).toHaveAttribute('aria-checked', 'true')
  })
})

describe('doctor request inbox and reply', () => {
  it('opens on waiting requests', async () => {
    const list = vi.spyOn(healthcare, 'listAppointments').mockResolvedValue(page([makeAppointment({ id: 9 })]))
    renderRoute('/doctor/requests', { user: doctorUser })
    expect(await screen.findByRole('link', { name: /Ayesha Khan/ })).toHaveAttribute('href', '/doctor/requests/9')
    expect(list).toHaveBeenCalledWith({ status: ['REQUESTED'] })
  })

  it('accepts without a message', async () => {
    vi.spyOn(healthcare, 'getAppointment').mockResolvedValue(makeAppointment())
    const decide = vi.spyOn(healthcare, 'decideAppointment').mockResolvedValue(makeAppointment({ status: 'ACCEPTED' }))
    renderRoute('/doctor/requests/5', { user: doctorUser })
    expect(await screen.findByText('Sore throat for two days')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(decide).toHaveBeenCalledWith(5, 'ACCEPT', '')
  })

  it('needs a message to redirect to an in-person visit', async () => {
    vi.spyOn(healthcare, 'getAppointment').mockResolvedValue(makeAppointment())
    const decide = vi.spyOn(healthcare, 'decideAppointment').mockResolvedValue(makeAppointment({ status: 'REDIRECTED' }))
    renderRoute('/doctor/requests/5', { user: doctorUser })
    await userEvent.click(await screen.findByRole('button', { name: 'Visit in person' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Tell the student what to do next.')
    expect(decide).not.toHaveBeenCalled()

    await userEvent.type(screen.getByLabelText('Message to the student'), 'Please come to the MC now.')
    await userEvent.click(screen.getByRole('button', { name: 'Visit in person' }))
    expect(decide).toHaveBeenCalledWith(5, 'REDIRECT', 'Please come to the MC now.')
  })

  it('shows a conflict from the server', async () => {
    vi.spyOn(healthcare, 'getAppointment').mockResolvedValue(makeAppointment())
    vi.spyOn(healthcare, 'decideAppointment').mockRejectedValue(new ApiError('This request has already been answered.', 409, 'not_pending'))
    renderRoute('/doctor/requests/5', { user: doctorUser })
    await userEvent.click(await screen.findByRole('button', { name: 'Accept' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('already been answered')
  })

  it('has no detectable accessibility violations', async () => {
    vi.spyOn(healthcare, 'getAppointment').mockResolvedValue(makeAppointment({ is_after_curfew: true }))
    const { container } = renderRoute('/doctor/requests/5', { user: doctorUser })
    await screen.findByRole('button', { name: 'Accept' })
    expect(await findA11yViolations(container)).toEqual([])
  })
})

describe('availability editor', () => {
  it('adds a slot and saves the whole week', async () => {
    const save = vi.spyOn(healthcare, 'saveAvailability').mockResolvedValue([])
    renderRoute('/doctor/availability', { user: doctorUser })

    await userEvent.click(await screen.findByRole('button', { name: 'Add a Friday slot' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save schedule' }))
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith([
        { day_of_week: 0, start_time: '09:00', end_time: '13:00' },
        { day_of_week: 2, start_time: '14:00', end_time: '18:00' },
        { day_of_week: 4, start_time: '09:00', end_time: '13:00' },
      ]),
    )
    expect(await screen.findByText(/Schedule saved/)).toBeInTheDocument()
  })

  it('refuses overlapping slots before sending', async () => {
    const save = vi.spyOn(healthcare, 'saveAvailability')
    renderRoute('/doctor/availability', { user: doctorUser })
    await userEvent.click(await screen.findByRole('button', { name: 'Add a Monday slot' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save schedule' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Monday has overlapping time slots.')
    expect(save).not.toHaveBeenCalled()
  })

  it('removes a slot', async () => {
    const save = vi.spyOn(healthcare, 'saveAvailability').mockResolvedValue([])
    renderRoute('/doctor/availability', { user: doctorUser })
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Monday slot 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save schedule' }))
    await waitFor(() => expect(save).toHaveBeenCalledWith([{ day_of_week: 2, start_time: '14:00', end_time: '18:00' }]))
  })
})
