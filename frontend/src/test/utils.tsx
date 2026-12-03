import { render } from '@testing-library/react'
import axe from 'axe-core'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'
import { routes } from '@/routes/routes'
import * as authService from '@/services/authService'
import * as exitService from '@/services/exitService'
import * as healthService from '@/services/healthService'
import * as healthcareService from '@/services/healthcareService'
import * as supportService from '@/services/supportService'
import type { CurrentUser, Role } from '@/types/auth'
import type { ExitRequest, Paginated, PassCheck } from '@/types/exits'
import type { Appointment, Doctor } from '@/types/healthcare'
import type { AdminStats } from '@/types/support'

const hostel = { id: 1, name: 'Rose Hall', curfew_time: '22:00:00' }

/** Synthetic signed-in users for each role, shaped like GET /api/auth/me/. */
export function makeUser(role: Role, overrides: Partial<CurrentUser> = {}): CurrentUser {
  const profiles: Record<Role, CurrentUser['profile']> = {
    STUDENT: { registration_no: '2026001', room_no: 'R-104', hostel },
    WARDEN: { hostel, is_on_duty: true },
    GATE_SECURITY: { gate_name: 'Main gate' },
    DOCTOR: { specialty: 'General physician', is_available_now: true },
    ADMIN: null,
  }
  return {
    id: 1,
    email: `${role.toLowerCase()}@demo.bonita.test`,
    first_name: 'Ayesha',
    last_name: 'Khan',
    full_name: 'Ayesha Khan',
    role,
    profile: profiles[role],
    ...overrides,
  }
}

export function emptyPage<T>(): Paginated<T> {
  return { count: 0, next: null, previous: null, results: [] }
}

export function page<T>(results: T[]): Paginated<T> {
  return { count: results.length, next: null, previous: null, results }
}

interface RenderOptions {
  /** Signed-in user, or null (default) for a visitor. */
  user?: CurrentUser | null
  /** Simulate the API being unreachable when the session is first checked. */
  serverDown?: boolean
}

/**
 * Render the real route table at a path, with the session mocked: no network.
 * Returns the router so tests can assert on navigation.
 */
export function renderRoute(path = '/', { user = null, serverDown = false }: RenderOptions = {}) {
  const csrf = vi.spyOn(authService, 'ensureCsrfCookie').mockResolvedValue()
  if (serverDown) csrf.mockRejectedValueOnce(new Error('network down'))
  vi.spyOn(authService, 'fetchCurrentUser').mockResolvedValue(user)
  if (!vi.isMockFunction(healthService.fetchHealth)) {
    vi.spyOn(healthService, 'fetchHealth').mockResolvedValue({ status: 'ok', database: 'ok' })
  }
  // Pages that list exit data get an empty list unless a test mocks something else.
  if (!vi.isMockFunction(exitService.listExitRequests)) {
    vi.spyOn(exitService, 'listExitRequests').mockResolvedValue(emptyPage())
  }
  if (!vi.isMockFunction(exitService.listMovements)) {
    vi.spyOn(exitService, 'listMovements').mockResolvedValue(emptyPage())
  }
  if (!vi.isMockFunction(healthcareService.listAppointments)) {
    vi.spyOn(healthcareService, 'listAppointments').mockResolvedValue(emptyPage())
  }
  if (!vi.isMockFunction(healthcareService.listCurfewAlerts)) {
    vi.spyOn(healthcareService, 'listCurfewAlerts').mockResolvedValue(emptyPage())
  }
  if (!vi.isMockFunction(healthcareService.listDoctors)) {
    vi.spyOn(healthcareService, 'listDoctors').mockResolvedValue([])
  }
  if (!vi.isMockFunction(healthcareService.getMyDoctorProfile)) {
    vi.spyOn(healthcareService, 'getMyDoctorProfile').mockResolvedValue(makeDoctor())
  }
  if (!vi.isMockFunction(supportService.getUnreadCount)) {
    vi.spyOn(supportService, 'getUnreadCount').mockResolvedValue({ unread: 0 })
  }
  if (!vi.isMockFunction(supportService.listNotifications)) {
    vi.spyOn(supportService, 'listNotifications').mockResolvedValue(emptyPage())
  }
  if (!vi.isMockFunction(supportService.getEmergencyNotice)) {
    vi.spyOn(supportService, 'getEmergencyNotice').mockResolvedValue(null)
  }
  if (!vi.isMockFunction(supportService.getAdminStats)) {
    vi.spyOn(supportService, 'getAdminStats').mockResolvedValue(makeStats())
  }
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const view = render(<RouterProvider router={router} />)
  return { router, ...view }
}

/**
 * Run axe-core accessibility checks against a container.
 * Colour contrast is skipped because jsdom cannot compute rendered colours;
 * contrast is checked by calculation instead (see docs/design-system.md).
 */
export async function findA11yViolations(container: Element) {
  const results = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false } },
  })
  return results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map((n) => n.target.join(' ')),
  }))
}

/** A synthetic exit request shaped like the API's response. */
export function makeExitRequest(overrides: Partial<ExitRequest> = {}): ExitRequest {
  const leave = new Date(Date.now() + 2 * 3_600_000)
  const back = new Date(leave.getTime() + 4 * 3_600_000)
  return {
    id: 7,
    student: { id: 1, full_name: 'Ayesha Khan', registration_no: '2026001', room_no: 'R-104', hostel: 'Rose Hall' },
    reason: 'Pharmacy and groceries',
    destination: 'Topi bazaar',
    departure_time: leave.toISOString(),
    expected_return_time: back.toISOString(),
    status: 'PENDING_WARDEN',
    status_label: 'Waiting for warden',
    requires_guardian_confirmation: false,
    guardian_reasons: [],
    guardian_confirmation: null,
    reviewed_by: null,
    reviewed_at: null,
    warden_remarks: '',
    gate_pass: null,
    is_overdue: false,
    created_at: new Date().toISOString(),
    ...overrides,
  }
}

export function makePassCheck(overrides: Partial<PassCheck> = {}): PassCheck {
  const now = Date.now()
  return {
    short_code: 'ACD-234',
    status: 'ACTIVE',
    status_label: 'Active',
    valid_from: new Date(now - 600_000).toISOString(),
    valid_until: new Date(now + 4 * 3_600_000).toISOString(),
    student: { full_name: 'Ayesha Khan', registration_no: '2026001', hostel: 'Rose Hall' },
    destination: 'Topi bazaar',
    departure_time: new Date(now).toISOString(),
    expected_return_time: new Date(now + 4 * 3_600_000).toISOString(),
    exited_at: null,
    returned_at: null,
    is_overdue: false,
    allowed_action: 'EXIT',
    blocked: null,
    ...overrides,
  }
}

export function makeDoctor(overrides: Partial<Doctor> = {}): Doctor {
  return {
    id: 11,
    name: 'Amna Siddiqui',
    specialty: 'General physician',
    is_available_now: false,
    on_duty_now: true,
    availability_slots: [
      { id: 1, day_of_week: 0, day_name: 'Monday', start_time: '09:00:00', end_time: '13:00:00' },
      { id: 2, day_of_week: 2, day_name: 'Wednesday', start_time: '14:00:00', end_time: '18:00:00' },
    ],
    ...overrides,
  }
}

export function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 5,
    student: { id: 1, full_name: 'Ayesha Khan', registration_no: '2026001', hostel: 'Rose Hall', room_no: 'R-104' },
    doctor: { id: 11, name: 'Amna Siddiqui', specialty: 'General physician' },
    reason: 'Sore throat for two days',
    preferred_time: new Date(Date.now() + 86_400_000).toISOString(),
    is_after_curfew: false,
    status: 'REQUESTED',
    status_label: 'Requested',
    doctor_response: '',
    responded_at: null,
    created_at: new Date().toISOString(),
    ...overrides,
  }
}

export function makeStats(overrides: Partial<AdminStats> = {}): AdminStats {
  return {
    generated_at: new Date().toISOString(),
    users_by_role: { STUDENT: 6, WARDEN: 2, GATE_SECURITY: 2, DOCTOR: 3, ADMIN: 1 },
    exit_requests_by_status: {
      PENDING_GUARDIAN: 1,
      PENDING_WARDEN: 1,
      APPROVED: 3,
      REJECTED: 1,
      CANCELLED: 0,
      COMPLETED: 1,
    },
    students_out_now: 1,
    students_overdue: 0,
    appointments_by_status: { REQUESTED: 2, ACCEPTED: 1, DEFERRED: 1, REDIRECTED: 1, CANCELLED: 0 },
    curfew_alerts_open: 1,
    audit_events_last_24h: 42,
    ...overrides,
  }
}
