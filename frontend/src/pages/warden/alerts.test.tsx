import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import * as healthcare from '@/services/healthcareService'
import type { CurfewAlert } from '@/types/healthcare'
import { findA11yViolations, makeUser, page, renderRoute } from '@/test/utils'

const warden = makeUser('WARDEN')

const alert: CurfewAlert = {
  id: 3,
  student_name: 'Sana Javed',
  registration_no: '2026004',
  room_no: 'J-115',
  visit_time: new Date().toISOString(),
  created_at: new Date().toISOString(),
  acknowledged_at: null,
  is_acknowledged: false,
  visit_cancelled: false,
}

describe('after-curfew alerts', () => {
  it('lists who needs a visit and marks it as seen', async () => {
    vi.spyOn(healthcare, 'listCurfewAlerts')
      .mockResolvedValueOnce(page([alert]))
      .mockResolvedValue(page([{ ...alert, is_acknowledged: true, acknowledged_at: new Date().toISOString() }]))
    const ack = vi.spyOn(healthcare, 'acknowledgeCurfewAlert').mockResolvedValue({ ...alert, is_acknowledged: true })
    renderRoute('/warden/alerts', { user: warden })

    expect(await screen.findByText('Sana Javed')).toBeInTheDocument()
    expect(screen.getByText(/room J-115/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Mark as seen: Sana Javed' }))
    expect(ack).toHaveBeenCalledWith(3)
    expect(await screen.findByText(/^Seen/)).toBeInTheDocument()
  })

  it('shows a cancelled visit', async () => {
    vi.spyOn(healthcare, 'listCurfewAlerts').mockResolvedValue(page([{ ...alert, visit_cancelled: true }]))
    renderRoute('/warden/alerts', { user: warden })
    expect(await screen.findByText('Visit cancelled')).toBeInTheDocument()
  })

  it('counts unseen alerts on the dashboard', async () => {
    const list = vi.spyOn(healthcare, 'listCurfewAlerts').mockResolvedValue(page([alert]))
    renderRoute('/warden', { user: warden })
    expect(await screen.findByRole('link', { name: /After-curfew MC visits \(unseen\)\s*1/ })).toHaveAttribute('href', '/warden/alerts')
    expect(list).toHaveBeenCalledWith(true)
  })

  it('has no detectable accessibility violations', async () => {
    vi.spyOn(healthcare, 'listCurfewAlerts').mockResolvedValue(page([alert]))
    const { container } = renderRoute('/warden/alerts', { user: warden })
    await screen.findByText('Sana Javed')
    expect(await findA11yViolations(container)).toEqual([])
  })
})
