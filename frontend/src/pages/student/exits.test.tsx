import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { ApiError } from '@/services/apiClient'
import * as exitService from '@/services/exitService'
import { findA11yViolations, makeExitRequest, makeUser, page, renderRoute } from '@/test/utils'

const student = makeUser('STUDENT')

/** "2030-01-15T10:00" style value for datetime-local inputs, `hours` from now. */
function inputValue(hours: number) {
  const d = new Date(Date.now() + hours * 3_600_000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

describe('student exit requests list', () => {
  it('shows an empty state with a call to action', async () => {
    renderRoute('/student/exits', { user: student })
    expect(await screen.findByText('No requests yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Make your first request' })).toHaveAttribute('href', '/student/exits/new')
  })

  it('lists requests with their status, linking to each', async () => {
    vi.spyOn(exitService, 'listExitRequests').mockResolvedValue(
      page([makeExitRequest({ id: 3, destination: 'Islamabad' }), makeExitRequest({ id: 2, status: 'REJECTED' })]),
    )
    renderRoute('/student/exits', { user: student })
    const link = await screen.findByRole('link', { name: /Islamabad/ })
    expect(link).toHaveAttribute('href', '/student/exits/3')
    expect(within(link).getByText('Waiting for warden')).toBeInTheDocument()
    expect(screen.getByText('Rejected')).toBeInTheDocument()
  })

  it('shows an error with retry when loading fails', async () => {
    const list = vi.spyOn(exitService, 'listExitRequests').mockRejectedValue(new ApiError('Server error', 500, 'error'))
    renderRoute('/student/exits', { user: student })
    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toHaveTextContent('Couldn’t load this')
    list.mockResolvedValue(page([]))
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No requests yet')).toBeInTheDocument()
  })
})

describe('new exit request form', () => {
  it('validates before sending', async () => {
    const submit = vi.spyOn(exitService, 'submitExitRequest')
    renderRoute('/student/exits/new', { user: student })
    await userEvent.click(await screen.findByRole('button', { name: 'Send request' }))

    expect(await screen.findByText('Where are you going?')).toBeInTheDocument()
    expect(screen.getByText('Please give a short reason.')).toBeInTheDocument()
    expect(screen.getByText('Choose when you’ll leave.')).toBeInTheDocument()
    expect(screen.getByLabelText('Destination')).toHaveAttribute('aria-invalid', 'true')
    expect(submit).not.toHaveBeenCalled()
  })

  it('refuses a return before departure', async () => {
    const submit = vi.spyOn(exitService, 'submitExitRequest')
    renderRoute('/student/exits/new', { user: student })
    await userEvent.type(await screen.findByLabelText('Destination'), 'Topi')
    await userEvent.type(screen.getByLabelText('Reason'), 'Groceries')
    await userEvent.type(screen.getByLabelText('Leaving at'), inputValue(5))
    await userEvent.type(screen.getByLabelText('Back by'), inputValue(3))
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }))
    expect(await screen.findByText('Return must be after departure.')).toBeInTheDocument()
    expect(submit).not.toHaveBeenCalled()
  })

  it('sends ISO times and opens the new request', async () => {
    const created = makeExitRequest({ id: 42, destination: 'Topi bazaar' })
    const submit = vi.spyOn(exitService, 'submitExitRequest').mockResolvedValue(created)
    vi.spyOn(exitService, 'getExitRequest').mockResolvedValue(created)
    const { router } = renderRoute('/student/exits/new', { user: student })

    await userEvent.type(await screen.findByLabelText('Destination'), '  Topi bazaar ')
    await userEvent.type(screen.getByLabelText('Reason'), 'Groceries')
    await userEvent.type(screen.getByLabelText('Leaving at'), inputValue(2))
    await userEvent.type(screen.getByLabelText('Back by'), inputValue(5))
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/student/exits/42'))
    const body = submit.mock.calls[0][0]
    expect(body.destination).toBe('Topi bazaar')
    expect(body.departure_time).toMatch(/Z$/)
    expect(await screen.findByText(/Request sent\. We’ll update this page/)).toBeInTheDocument()
  })

  it('shows server-side field errors next to the field', async () => {
    vi.spyOn(exitService, 'submitExitRequest').mockRejectedValue(
      new ApiError('Some of the submitted data is invalid.', 400, 'invalid', {
        departure_time: ['Requests can be made at most 30 days ahead.'],
      }),
    )
    renderRoute('/student/exits/new', { user: student })
    await userEvent.type(await screen.findByLabelText('Destination'), 'Topi')
    await userEvent.type(screen.getByLabelText('Reason'), 'Groceries')
    await userEvent.type(screen.getByLabelText('Leaving at'), inputValue(2))
    await userEvent.type(screen.getByLabelText('Back by'), inputValue(5))
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }))
    expect(await screen.findByText('Requests can be made at most 30 days ahead.')).toBeInTheDocument()
  })

  it('shows a conflict message from the server', async () => {
    vi.spyOn(exitService, 'submitExitRequest').mockRejectedValue(
      new ApiError('You already have an open exit request for this time.', 409, 'overlapping_request'),
    )
    renderRoute('/student/exits/new', { user: student })
    await userEvent.type(await screen.findByLabelText('Destination'), 'Topi')
    await userEvent.type(screen.getByLabelText('Reason'), 'Groceries')
    await userEvent.type(screen.getByLabelText('Leaving at'), inputValue(2))
    await userEvent.type(screen.getByLabelText('Back by'), inputValue(5))
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('already have an open exit request')
  })

  it('has no detectable accessibility violations', async () => {
    const { container } = renderRoute('/student/exits/new', { user: student })
    await screen.findByLabelText('Destination')
    expect(await findA11yViolations(container)).toEqual([])
  })
})

describe('exit request detail', () => {
  const approved = makeExitRequest({
    id: 9,
    status: 'APPROVED',
    warden_remarks: 'Back before curfew.',
    reviewed_by: { id: 5, full_name: 'Warden Rose', role: 'WARDEN' },
    gate_pass: {
      status: 'ACTIVE',
      status_label: 'Active',
      valid_from: new Date().toISOString(),
      valid_until: new Date(Date.now() + 3_600_000).toISOString(),
      exited_at: null,
      returned_at: null,
    },
  })

  it('shows the QR pass, short code and remarks for an approved trip', async () => {
    vi.spyOn(exitService, 'getExitRequest').mockResolvedValue(approved)
    const getPass = vi.spyOn(exitService, 'getGatePass').mockResolvedValue({
      short_code: 'ACD-234',
      qr_payload: 'token:signature',
      valid_from: approved.gate_pass!.valid_from,
      valid_until: approved.gate_pass!.valid_until,
      status: 'ACTIVE',
      status_label: 'Active',
    })
    renderRoute('/student/exits/9', { user: student })

    expect(await screen.findByText('ACD-234')).toBeInTheDocument()
    expect(getPass).toHaveBeenCalledWith(9)
    expect(screen.getByRole('img', { name: 'QR code for your gate pass' })).toBeInTheDocument()
    expect(screen.getByText('Back before curfew.')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Request progress' })).toHaveTextContent('Approved by Warden Rose')
  })

  it('does not fetch a pass while pending', async () => {
    vi.spyOn(exitService, 'getExitRequest').mockResolvedValue(makeExitRequest({ id: 9 }))
    const getPass = vi.spyOn(exitService, 'getGatePass')
    renderRoute('/student/exits/9', { user: student })
    expect(await screen.findByRole('heading', { level: 1, name: 'Topi bazaar' })).toBeInTheDocument()
    expect(getPass).not.toHaveBeenCalled()
  })

  it('cancels after confirmation', async () => {
    const cancelled = makeExitRequest({ id: 9, status: 'CANCELLED' })
    // Like the server: pending at first, cancelled when refetched after the change.
    vi.spyOn(exitService, 'getExitRequest').mockResolvedValueOnce(makeExitRequest({ id: 9 })).mockResolvedValue(cancelled)
    const cancel = vi.spyOn(exitService, 'cancelExitRequest').mockResolvedValue(cancelled)
    renderRoute('/student/exits/9', { user: student })

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel this request' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cancel this request?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, cancel it' }))

    expect(cancel).toHaveBeenCalledWith(9)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findAllByText('Cancelled')).not.toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Cancel this request' })).not.toBeInTheDocument()
  })

  it('treats another student’s request as not found', async () => {
    vi.spyOn(exitService, 'getExitRequest').mockRejectedValue(new ApiError('Exit request not found.', 404, 'not_found'))
    renderRoute('/student/exits/99', { user: student })
    expect(await screen.findByText('We couldn’t find that')).toBeInTheDocument()
  })
})

describe('my gate pass page', () => {
  it('explains when there is no pass', async () => {
    renderRoute('/student/pass', { user: student })
    expect(await screen.findByText('No active gate pass')).toBeInTheDocument()
    expect(exitService.listExitRequests).toHaveBeenCalledWith({ status: ['APPROVED'] })
  })
})
