import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { ApiError } from '@/services/apiClient'
import * as exitService from '@/services/exitService'
import type { GuardianLinkInfo } from '@/types/exits'
import { findA11yViolations, renderRoute } from '@/test/utils'

const info: GuardianLinkInfo = {
  student_first_name: 'Hira',
  hostel: 'Rose Hall',
  destination: 'Islamabad (family visit)',
  departure_time: new Date(Date.now() + 86_400_000).toISOString(),
  expected_return_time: new Date(Date.now() + 2 * 86_400_000).toISOString(),
  status: 'PENDING',
  expires_at: new Date(Date.now() + 86_400_000).toISOString(),
  can_respond: true,
}

describe('guardian confirmation page', () => {
  it('works without signing in and records a confirmation', async () => {
    const get = vi.spyOn(exitService, 'getGuardianLink').mockResolvedValue(info)
    const answer = vi.spyOn(exitService, 'answerGuardianLink').mockResolvedValue({ status: 'CONFIRMED' })
    renderRoute('/guardian/confirm/abc123')

    expect(await screen.findByRole('heading', { level: 1, name: 'Is Hira’s trip okay with you?' })).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith('abc123')
    expect(screen.getByText('Islamabad (family visit)')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Yes, I confirm' }))
    expect(answer).toHaveBeenCalledWith('abc123', 'CONFIRM')
    expect(await screen.findByText('Thank you, your answer is saved')).toBeInTheDocument()
  })

  it('records a decline', async () => {
    vi.spyOn(exitService, 'getGuardianLink').mockResolvedValue(info)
    const answer = vi.spyOn(exitService, 'answerGuardianLink').mockResolvedValue({ status: 'DECLINED' })
    renderRoute('/guardian/confirm/abc123')
    await userEvent.click(await screen.findByRole('button', { name: 'No, I don’t agree' }))
    expect(answer).toHaveBeenCalledWith('abc123', 'DECLINE')
    expect(await screen.findByText(/You declined Hira’s trip/)).toBeInTheDocument()
  })

  it('explains an invalid link', async () => {
    vi.spyOn(exitService, 'getGuardianLink').mockRejectedValue(new ApiError('This link is not valid.', 404, 'link_not_found'))
    renderRoute('/guardian/confirm/nope')
    expect(await screen.findByRole('heading', { name: 'This link isn’t valid' }, { timeout: 3000 })).toBeInTheDocument()
  })

  it('shows no buttons once answered or expired', async () => {
    vi.spyOn(exitService, 'getGuardianLink').mockResolvedValue({ ...info, status: 'CONFIRMED', can_respond: false })
    renderRoute('/guardian/confirm/abc123')
    expect(await screen.findByText('This link has already been answered.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Yes, I confirm' })).not.toBeInTheDocument()
  })

  it('shows an expiry error from the server', async () => {
    vi.spyOn(exitService, 'getGuardianLink').mockResolvedValue(info)
    vi.spyOn(exitService, 'answerGuardianLink').mockRejectedValue(new ApiError('This link has expired.', 410, 'link_expired'))
    renderRoute('/guardian/confirm/abc123')
    await userEvent.click(await screen.findByRole('button', { name: 'Yes, I confirm' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This link has expired.')
  })

  it('has no detectable accessibility violations', async () => {
    vi.spyOn(exitService, 'getGuardianLink').mockResolvedValue(info)
    const { container } = renderRoute('/guardian/confirm/abc123')
    await screen.findByRole('button', { name: 'Yes, I confirm' })
    expect(await findA11yViolations(container)).toEqual([])
  })
})
