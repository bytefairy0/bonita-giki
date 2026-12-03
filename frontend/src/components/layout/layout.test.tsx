import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { ApiError } from '@/services/apiClient'
import * as healthService from '@/services/healthService'
import { renderRoute } from '@/test/utils'
import { publicNavLinks } from './navigation'

describe('public layout', () => {
  beforeEach(() => {
    vi.spyOn(healthService, 'fetchHealth').mockResolvedValue({ status: 'ok', database: 'ok' })
  })

  it('offers a skip link that targets the main content', () => {
    renderRoute('/')

    const skip = screen.getByRole('link', { name: 'Skip to content' })
    expect(skip).toHaveAttribute('href', '#main-content')
    expect(document.getElementById('main-content')).toBe(screen.getByRole('main'))
  })

  it('lists every section link in the main navigation', () => {
    renderRoute('/')

    const nav = screen.getByRole('navigation', { name: 'Main' })
    for (const link of publicNavLinks) {
      expect(within(nav).getByRole('link', { name: link.label })).toHaveAttribute('href', link.href)
    }
  })

  it('points every navigation anchor at a section that exists on the landing page', () => {
    renderRoute('/')

    for (const link of publicNavLinks) {
      const id = link.href.split('#')[1]
      expect(document.getElementById(id), `missing section #${id}`).not.toBeNull()
    }
  })

  it('opens and closes the mobile menu', async () => {
    const user = userEvent.setup()
    renderRoute('/')

    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    const dialog = await screen.findByRole('dialog', { name: 'Menu' })
    expect(within(dialog).getByRole('link', { name: 'Healthcare' })).toHaveAttribute('href', '/#healthcare')

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('states in the footer that this is a prototype with synthetic data', () => {
    renderRoute('/')

    expect(within(screen.getByRole('contentinfo')).getByText(/academic prototype using synthetic data only/i)).toBeInTheDocument()
  })
})

describe('development backend status', () => {
  it('reports a connected backend', async () => {
    vi.spyOn(healthService, 'fetchHealth').mockResolvedValue({ status: 'ok', database: 'ok' })
    renderRoute('/')

    expect(await screen.findByText(/backend and database connected/i)).toBeInTheDocument()
  })

  it('reports an unreachable backend', async () => {
    vi.spyOn(healthService, 'fetchHealth').mockRejectedValue(new ApiError('Cannot reach the server.', null, 'network_error'))
    renderRoute('/')

    expect(await screen.findByText(/backend unreachable/i)).toBeInTheDocument()
  })
})
