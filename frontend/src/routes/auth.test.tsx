import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { roleMeta } from '@/lib/roles'
import { ApiError } from '@/services/apiClient'
import * as authService from '@/services/authService'
import { findA11yViolations, makeUser, renderRoute } from '@/test/utils'
import type { Role } from '@/types/auth'

const ROLES: Role[] = ['STUDENT', 'WARDEN', 'GATE_SECURITY', 'DOCTOR', 'ADMIN']

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup()
  const submit = await screen.findByRole('button', { name: /sign in/i }) // wait for the session check
  if (email) await user.type(screen.getByLabelText('Email'), email)
  if (password) await user.type(screen.getByLabelText('Password'), password)
  await user.click(submit)
  return user
}

describe('sign-in page', () => {
  it('validates the form before contacting the server', async () => {
    const login = vi.spyOn(authService, 'login')
    renderRoute('/login')

    await fillAndSubmit('', '')

    expect(await screen.findByText('Enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(login).not.toHaveBeenCalled()
  })

  it('rejects a malformed email address', async () => {
    const login = vi.spyOn(authService, 'login')
    renderRoute('/login')

    await fillAndSubmit('not-an-email', 'whatever')

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
  })

  it.each(ROLES)('signs a %s in and opens their dashboard', async (role) => {
    const signedIn = makeUser(role)
    const login = vi.spyOn(authService, 'login').mockResolvedValue(signedIn)
    const { router } = renderRoute('/login')

    await fillAndSubmit(signedIn.email, 'correct-password')

    await waitFor(() => expect(router.state.location.pathname).toBe(roleMeta[role].homePath))
    expect(login).toHaveBeenCalledWith({ email: signedIn.email, password: 'correct-password' })
    expect(await screen.findByRole('heading', { level: 1, name: /ayesha/i })).toBeInTheDocument()
  })

  it('shows a clear message for wrong credentials and stays on the page', async () => {
    vi.spyOn(authService, 'login').mockRejectedValue(
      new ApiError('Email or password is incorrect.', 400, 'invalid_credentials'),
    )
    const { router } = renderRoute('/login')

    await fillAndSubmit('student@demo.bonita.test', 'wrong')

    expect(await screen.findByRole('alert')).toHaveTextContent(/don’t match an account/i)
    expect(router.state.location.pathname).toBe('/login')
    expect(screen.getByRole('button', { name: /sign in/i })).toBeEnabled()
  })

  it('tells the user when they are rate limited', async () => {
    vi.spyOn(authService, 'login').mockRejectedValue(new ApiError('Throttled', 429, 'throttled'))
    renderRoute('/login')

    await fillAndSubmit('student@demo.bonita.test', 'x')

    expect(await screen.findByRole('alert')).toHaveTextContent(/too many attempts/i)
  })

  it('returns to the originally requested page after sign-in', async () => {
    vi.spyOn(authService, 'login').mockResolvedValue(makeUser('WARDEN'))
    const { router } = renderRoute('/login?next=%2Fwarden')

    await fillAndSubmit('warden@demo.bonita.test', 'pw')

    await waitFor(() => expect(router.state.location.pathname).toBe('/warden'))
  })

  it('returns to a deep page inside the role’s section, not just its home', async () => {
    vi.spyOn(authService, 'login').mockResolvedValue(makeUser('STUDENT'))
    const { router } = renderRoute(`/login?next=${encodeURIComponent('/student/exits/new')}`)

    await fillAndSubmit('student@demo.bonita.test', 'pw')

    await waitFor(() => expect(router.state.location.pathname).toBe('/student/exits/new'))
    // Stays there: the signed-in guard must not bounce to the home page afterwards.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(router.state.location.pathname).toBe('/student/exits/new')
  })

  it.each([
    ['another site', 'https://evil.example/steal'],
    ['protocol-relative URL', '//evil.example'],
    ['another role’s area', '/manage'],
  ])('ignores a ?next= pointing to %s', async (_label, next) => {
    vi.spyOn(authService, 'login').mockResolvedValue(makeUser('STUDENT'))
    const { router } = renderRoute(`/login?next=${encodeURIComponent(next)}`)

    await fillAndSubmit('student@demo.bonita.test', 'pw')

    await waitFor(() => expect(router.state.location.pathname).toBe('/student'))
  })

  it('toggles password visibility', async () => {
    const user = userEvent.setup()
    renderRoute('/login')
    const password = await screen.findByLabelText('Password')
    expect(password).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: 'Show password' }))

    expect(password).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('sends signed-in users straight to their dashboard', async () => {
    const { router } = renderRoute('/login', { user: makeUser('DOCTOR') })

    await waitFor(() => expect(router.state.location.pathname).toBe('/doctor'))
  })

  it('has no detectable accessibility violations', async () => {
    const { container } = renderRoute('/login')
    await screen.findByLabelText('Email')

    expect(await findA11yViolations(container)).toEqual([])
  })
})

describe('protected routes', () => {
  it('sends visitors to sign-in and remembers where they were going', async () => {
    const { router } = renderRoute('/warden')

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toBe(`?next=${encodeURIComponent('/warden')}`)
  })

  it.each(ROLES)('lets a %s open their own dashboard', async (role) => {
    renderRoute(roleMeta[role].homePath, { user: makeUser(role) })

    expect(await screen.findByRole('heading', { level: 1, name: /ayesha/i })).toBeInTheDocument()
    expect(screen.getByText(`${roleMeta[role].label} dashboard`)).toBeInTheDocument()
  })

  it.each([
    ['STUDENT', '/warden'],
    ['WARDEN', '/doctor'],
    ['GATE_SECURITY', '/student'],
    ['DOCTOR', '/manage'],
    ['ADMIN', '/security'],
  ] as const)('shows a 403 page when a %s opens %s', async (role, path) => {
    renderRoute(path, { user: makeUser(role) })

    expect(await screen.findByRole('heading', { name: /isn’t part of your role/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /go to my dashboard/i })).toHaveAttribute(
      'href',
      roleMeta[role].homePath,
    )
  })

  it('shows a retry screen when the server cannot be reached, then recovers', async () => {
    const user = userEvent.setup()
    renderRoute('/student', { user: makeUser('STUDENT'), serverDown: true })

    expect(await screen.findByRole('alert')).toHaveTextContent(/can’t reach bonita giki/i)

    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { level: 1, name: /ayesha/i })).toBeInTheDocument()
  })
})

describe('dashboard layout', () => {
  it('shows only the signed-in role’s navigation', async () => {
    renderRoute('/student', { user: makeUser('STUDENT') })

    const nav = await screen.findByRole('navigation', { name: 'Dashboard' })
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Exit requests' })).toHaveAttribute('href', '/student/exits')
    expect(within(nav).getByRole('link', { name: 'Doctors' })).toHaveAttribute('href', '/student/doctors')
    expect(within(nav).queryByText('After-curfew alerts')).not.toBeInTheDocument() // warden-only
  })

  it('shows the student’s own account details and the emergency notice', async () => {
    renderRoute('/student', { user: makeUser('STUDENT') })

    expect(await screen.findByText('2026001')).toBeInTheDocument()
    expect(screen.getByText('Rose Hall')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: /in an emergency/i })).toBeInTheDocument()
  })

  it('signs out and returns to the sign-in page', async () => {
    const logout = vi.spyOn(authService, 'logout').mockResolvedValue()
    const user = userEvent.setup()
    const { router } = renderRoute('/warden', { user: makeUser('WARDEN') })

    const [desktopSignOut] = await screen.findAllByRole('button', { name: /sign out/i })
    await user.click(desktopSignOut)

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(logout).toHaveBeenCalledOnce()
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
  })

  it('keeps the user signed in and explains when sign-out fails', async () => {
    vi.spyOn(authService, 'logout').mockRejectedValue(new ApiError('down', null, 'network_error'))
    const user = userEvent.setup()
    const { router } = renderRoute('/warden', { user: makeUser('WARDEN') })

    const [desktopSignOut] = await screen.findAllByRole('button', { name: /sign out/i })
    await user.click(desktopSignOut)

    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn’t sign out/i)
    expect(router.state.location.pathname).toBe('/warden')
  })

  it('links administrators to the admin site', async () => {
    renderRoute('/manage', { user: makeUser('ADMIN') })

    expect(await screen.findByRole('link', { name: /open admin site/i })).toHaveAttribute('href', '/admin/')
  })

  it('has no detectable accessibility violations', async () => {
    const { container } = renderRoute('/student', { user: makeUser('STUDENT') })
    await screen.findByRole('heading', { level: 1, name: /ayesha/i })

    expect(await findA11yViolations(container)).toEqual([])
  })
})

describe('public header', () => {
  it('offers the dashboard instead of sign-in when already signed in', async () => {
    renderRoute('/', { user: makeUser('DOCTOR') })

    const banner = screen.getByRole('banner')
    expect(await within(banner).findByRole('link', { name: 'My dashboard' })).toHaveAttribute('href', '/doctor')
  })
})
