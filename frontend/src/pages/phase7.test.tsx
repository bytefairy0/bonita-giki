import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { ApiError } from '@/services/apiClient'
import * as exitService from '@/services/exitService'
import * as healthcare from '@/services/healthcareService'
import * as support from '@/services/supportService'
import type { AppNotification } from '@/types/support'
import { findA11yViolations, makeUser, page, renderRoute } from '@/test/utils'

function makeNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 1,
    kind: 'EXIT_STATUS',
    channel: 'IN_APP',
    title: 'Exit request approved',
    message: 'Your gate pass is ready.',
    link: '/student/exits/7',
    created_at: new Date().toISOString(),
    read_at: null,
    is_read: false,
    ...overrides,
  }
}

describe('notifications', () => {
  it('shows the unread count in the navigation', async () => {
    vi.spyOn(support, 'getUnreadCount').mockResolvedValue({ unread: 3 })
    renderRoute('/student', { user: makeUser('STUDENT') })
    const nav = await screen.findByRole('navigation', { name: 'Dashboard' })
    expect(await within(nav).findByRole('link', { name: /^Notifications\s*3\s*unread$/ }, { timeout: 3000 })).toHaveAttribute(
      'href',
      '/student/notifications',
    )
  })

  it('opens a notification: marks it read and follows its link', async () => {
    vi.spyOn(support, 'listNotifications').mockResolvedValue(page([makeNotification()]))
    const read = vi.spyOn(support, 'markNotificationRead').mockResolvedValue(makeNotification({ is_read: true }))
    const { router } = renderRoute('/student/notifications', { user: makeUser('STUDENT') })

    await userEvent.click(await screen.findByRole('button', { name: /^New\s*Exit request approved/ }, { timeout: 3000 }))
    expect(read).toHaveBeenCalledWith(1)
    await waitFor(() => expect(router.state.location.pathname).toBe('/student/exits/7'))
  })

  it('filters unread and marks everything read', async () => {
    vi.spyOn(support, 'getUnreadCount').mockResolvedValue({ unread: 2 })
    const list = vi.spyOn(support, 'listNotifications').mockResolvedValue(page([makeNotification()]))
    const all = vi.spyOn(support, 'markAllNotificationsRead').mockResolvedValue({ marked_read: 2 })
    renderRoute('/warden/notifications', { user: makeUser('WARDEN') })

    await userEvent.click(await screen.findByRole('button', { name: 'Unread (2)' }))
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ unread: true, page: 1 }))
    await userEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(all).toHaveBeenCalled()
  })

  it('shows an empty state', async () => {
    renderRoute('/doctor/notifications', { user: makeUser('DOCTOR') })
    expect(await screen.findByText('No notifications yet')).toBeInTheDocument()
  })

  it('has no detectable accessibility violations', async () => {
    vi.spyOn(support, 'listNotifications').mockResolvedValue(page([makeNotification(), makeNotification({ id: 2, is_read: true, link: '' })]))
    const { container } = renderRoute('/student/notifications', { user: makeUser('STUDENT') })
    await screen.findAllByText('Exit request approved')
    expect(await findA11yViolations(container)).toEqual([])
  })
})

describe('emergency notice', () => {
  it('shows the administrator’s current text', async () => {
    vi.spyOn(support, 'getEmergencyNotice').mockResolvedValue({
      id: 1,
      title: 'Ambulance: call ext. 2222',
      body: 'Call extension 2222 or go to the MC now.',
      updated_at: new Date().toISOString(),
    })
    renderRoute('/student/doctors', { user: makeUser('STUDENT') })
    expect(await screen.findByRole('heading', { name: 'Ambulance: call ext. 2222' })).toBeInTheDocument()
  })

  it('falls back to built-in safety text if the server fails', async () => {
    vi.spyOn(support, 'getEmergencyNotice').mockRejectedValue(new ApiError('down', null, 'network_error'))
    renderRoute('/student/doctors', { user: makeUser('STUDENT') })
    expect(await screen.findByRole('heading', { name: /In an emergency, don’t wait for the app/ })).toBeInTheDocument()
  })
})

describe('administrator', () => {
  const admin = makeUser('ADMIN')

  it('shows counts-only statistics', async () => {
    renderRoute('/manage', { user: admin })
    const section = (await screen.findByRole('heading', { name: 'Activity overview' })).closest('section')!
    expect(within(section).getByText('Students out now').nextSibling).toHaveTextContent('1')
    expect(within(section).getByText('Waiting for doctor')).toBeInTheDocument()
    expect(within(section).getByText('Audit events (24 h)').nextSibling).toHaveTextContent('42')
  })

  it('validates and publishes the emergency notice', async () => {
    const save = vi.spyOn(support, 'updateEmergencyNotice').mockResolvedValue({
      id: 2,
      title: 'Ambulance: call ext. 2222',
      body: 'Call extension 2222 or go to the MC now.',
      updated_at: new Date().toISOString(),
    })
    renderRoute('/manage', { user: admin })
    const title = await screen.findByLabelText('Title')
    await userEvent.clear(title)
    await userEvent.click(screen.getByRole('button', { name: 'Publish notice' }))
    expect(await screen.findByText('Give the notice a clear title.')).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()

    await userEvent.type(title, 'Ambulance: call ext. 2222')
    await userEvent.clear(screen.getByLabelText('Message'))
    await userEvent.type(screen.getByLabelText('Message'), 'Call extension 2222 or go to the MC now.')
    await userEvent.click(screen.getByRole('button', { name: 'Publish notice' }))
    expect(save).toHaveBeenCalledWith({ title: 'Ambulance: call ext. 2222', body: 'Call extension 2222 or go to the MC now.' })
    expect(await screen.findByText(/Notice updated/)).toBeInTheDocument()
  })

  it('browses and filters the audit log', async () => {
    const list = vi.spyOn(support, 'listAuditLog').mockResolvedValue(
      page([
        {
          id: 1,
          created_at: new Date().toISOString(),
          actor: null,
          action: 'guardian.confirmed',
          target_type: 'exits.exitrequest',
          target_id: '4',
          metadata: { relation: 'MOTHER' },
        },
      ]),
    )
    renderRoute('/manage/audit', { user: admin })
    expect(await screen.findByText('guardian.confirmed')).toBeInTheDocument()
    expect(screen.getByText('System / guardian link')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Action'), 'exit_request')
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ action: 'exit_request', actor: '', page: 1 }))
    await userEvent.type(screen.getByLabelText('Actor email'), 'warden')
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }))
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ action: 'exit_request', actor: 'warden', page: 1 }))
  })

  it('has no detectable accessibility violations on the dashboard', async () => {
    const { container } = renderRoute('/manage', { user: admin })
    await screen.findByRole('heading', { name: 'Activity overview' })
    await screen.findByLabelText('Title')
    expect(await findA11yViolations(container)).toEqual([])
  })
})

describe('history filters and failed counts', () => {
  it('filters a student’s past exit requests', async () => {
    const list = vi.spyOn(exitService, 'listExitRequests').mockResolvedValue(page([]))
    renderRoute('/student/exits', { user: makeUser('STUDENT') })
    await userEvent.click(await screen.findByRole('button', { name: 'Past' }))
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ status: ['COMPLETED', 'REJECTED', 'CANCELLED'] }))
    expect(await screen.findByText('No past requests')).toBeInTheDocument()
  })

  it('filters open appointments', async () => {
    const list = vi.spyOn(healthcare, 'listAppointments').mockResolvedValue(page([]))
    renderRoute('/student/appointments', { user: makeUser('STUDENT') })
    await userEvent.click(await screen.findByRole('button', { name: 'Open' }))
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ status: ['REQUESTED', 'ACCEPTED'] }))
  })

  it('says when a dashboard count could not load', async () => {
    vi.spyOn(exitService, 'listExitRequests').mockRejectedValue(new ApiError('Server error', 500, 'error'))
    renderRoute('/warden', { user: makeUser('WARDEN') })
    expect(await screen.findAllByText('Couldn’t load', {}, { timeout: 4000 })).toHaveLength(3)
  })
})
