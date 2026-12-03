import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import * as healthService from '@/services/healthService'
import { renderRoute } from '@/test/utils'

beforeEach(() => {
  vi.spyOn(healthService, 'fetchHealth').mockResolvedValue({ status: 'ok', database: 'ok' })
})

describe('app routes', () => {
  it('renders the landing page inside the public layout', async () => {
    renderRoute('/')

    expect(screen.getByRole('heading', { level: 1, name: /step out\. get care\. skip the runaround\./i })).toBeInTheDocument()
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
  })

  it('renders a 404 page for unknown routes and links back home', async () => {
    const { router } = renderRoute('/does-not-exist')

    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()

    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: /back to home/i }))

    expect(router.state.location.pathname).toBe('/')
    expect(await screen.findByRole('heading', { level: 1, name: /step out/i })).toBeInTheDocument()
  })

  it('navigates to /login from the header sign-in button', async () => {
    const { router } = renderRoute('/')

    await userEvent.click(within(screen.getByRole('banner')).getByRole('link', { name: 'Sign in' }))

    expect(router.state.location.pathname).toBe('/login')
  })
})
