import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { ApiError } from '@/services/apiClient'
import * as exitService from '@/services/exitService'
import { findA11yViolations, makeExitRequest, makeUser, page, renderRoute } from '@/test/utils'

const warden = makeUser('WARDEN')

describe('warden dashboard', () => {
  it('shows live counts linking to each queue', async () => {
    vi.spyOn(exitService, 'listExitRequests').mockImplementation(async (filters = {}) =>
      filters.out ? page([makeExitRequest(), makeExitRequest()]) : page([makeExitRequest()]),
    )
    renderRoute('/warden', { user: warden })
    const decide = await screen.findByRole('link', { name: /Need your decision\s*1/ })
    expect(decide).toHaveAttribute('href', '/warden/requests?view=pending')
    expect(await screen.findByRole('link', { name: /Out on a pass now\s*2/ })).toBeInTheDocument()
  })
})

describe('warden queue', () => {
  it('opens on requests that need a decision and switches tabs', async () => {
    const list = vi.spyOn(exitService, 'listExitRequests').mockResolvedValue(page([makeExitRequest({ id: 4 })]))
    renderRoute('/warden/requests', { user: warden })

    const row = await screen.findByRole('link', { name: /Ayesha Khan/ })
    expect(row).toHaveAttribute('href', '/warden/requests/4')
    expect(list).toHaveBeenLastCalledWith({ status: ['PENDING_WARDEN'], q: '', page: 1 })

    await userEvent.click(screen.getByRole('tab', { name: 'Out now' }))
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ out: true, q: '', page: 1 }))
  })

  it('searches', async () => {
    const list = vi.spyOn(exitService, 'listExitRequests').mockResolvedValue(page([]))
    renderRoute('/warden/requests?view=all', { user: warden })
    await userEvent.type(await screen.findByRole('searchbox'), 'hira')
    await userEvent.click(screen.getByRole('button', { name: 'Search' }))
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ q: 'hira', page: 1 }))
    expect(await screen.findByText('No requests match “hira”.')).toBeInTheDocument()
  })
})

describe('warden review page', () => {
  it('approves a request', async () => {
    vi.spyOn(exitService, 'getExitRequest').mockResolvedValue(makeExitRequest({ id: 4 }))
    const decide = vi
      .spyOn(exitService, 'decideExitRequest')
      .mockResolvedValue(makeExitRequest({ id: 4, status: 'APPROVED' }))
    renderRoute('/warden/requests/4', { user: warden })

    expect(await screen.findByText('Pharmacy and groceries')).toBeInTheDocument() // wardens see the reason
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }))
    expect(decide).toHaveBeenCalledWith(4, { decision: 'APPROVE', remarks: '', override_guardian: false })
  })

  it('requires a remark to reject', async () => {
    vi.spyOn(exitService, 'getExitRequest').mockResolvedValue(makeExitRequest({ id: 4 }))
    const decide = vi.spyOn(exitService, 'decideExitRequest')
    renderRoute('/warden/requests/4', { user: warden })

    await userEvent.click(await screen.findByRole('button', { name: 'Reject' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Add a short remark')
    expect(decide).not.toHaveBeenCalled()

    decide.mockResolvedValue(makeExitRequest({ id: 4, status: 'REJECTED' }))
    await userEvent.type(screen.getByLabelText('Remarks'), 'Exams tomorrow')
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }))
    expect(decide).toHaveBeenCalledWith(4, { decision: 'REJECT', remarks: 'Exams tomorrow', override_guardian: false })
  })

  it('needs an explicit override when the guardian has not confirmed', async () => {
    vi.spyOn(exitService, 'getExitRequest').mockResolvedValue(
      makeExitRequest({
        id: 4,
        status: 'PENDING_WARDEN',
        requires_guardian_confirmation: true,
        guardian_reasons: ['Overnight stay'],
        guardian_confirmation: { status: 'DECLINED', relation: 'Mother', responded_at: null, expires_at: new Date().toISOString() },
      }),
    )
    const decide = vi.spyOn(exitService, 'decideExitRequest').mockResolvedValue(makeExitRequest({ status: 'APPROVED' }))
    renderRoute('/warden/requests/4', { user: warden })

    expect(await screen.findByText(/The guardian declined this trip/)).toBeInTheDocument()
    const approve = screen.getByRole('button', { name: 'Approve' })
    expect(approve).toBeDisabled()

    await userEvent.click(screen.getByLabelText('I have confirmed this trip with the family another way'))
    await userEvent.click(approve)
    expect(await screen.findByRole('alert')).toHaveTextContent('Explain how you confirmed')
    expect(decide).not.toHaveBeenCalled()

    await userEvent.type(screen.getByLabelText('Remarks'), 'Called her mother')
    await userEvent.click(approve)
    expect(decide).toHaveBeenCalledWith(4, { decision: 'APPROVE', remarks: 'Called her mother', override_guardian: true })
  })

  it('shows the server’s reason when a decision is refused', async () => {
    vi.spyOn(exitService, 'getExitRequest').mockResolvedValue(makeExitRequest({ id: 4 }))
    vi.spyOn(exitService, 'decideExitRequest').mockRejectedValue(
      new ApiError('This request has already been decided.', 409, 'not_pending'),
    )
    renderRoute('/warden/requests/4', { user: warden })
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('already been decided')
  })

  it('hides the decision panel once decided', async () => {
    vi.spyOn(exitService, 'getExitRequest').mockResolvedValue(
      makeExitRequest({ id: 4, status: 'REJECTED', warden_remarks: 'Exams', reviewed_by: { id: 1, full_name: 'Warden Rose', role: 'WARDEN' } }),
    )
    renderRoute('/warden/requests/4', { user: warden })
    expect(await screen.findByText('Remarks by Warden Rose')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
  })

  it('has no detectable accessibility violations', async () => {
    vi.spyOn(exitService, 'getExitRequest').mockResolvedValue(makeExitRequest({ id: 4 }))
    const { container } = renderRoute('/warden/requests/4', { user: warden })
    await screen.findByRole('button', { name: 'Approve' })
    expect(await findA11yViolations(container)).toEqual([])
  })
})
