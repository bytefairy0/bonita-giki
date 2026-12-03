import {
  Bell,
  BellRing,
  CalendarClock,
  ClipboardList,
  DoorOpen,
  History,
  LayoutDashboard,
  QrCode,
  ScanLine,
  ShieldCheck,
  Stethoscope,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Role } from '@/types/auth'

export interface NavItem {
  label: string
  /** In-app route, or an absolute path served by Django when `external` is set. */
  to: string
  icon: LucideIcon
  /** Features from later phases are listed but not yet clickable. */
  available: boolean
  external?: boolean
  /** Shows the unread-notification count next to the label. */
  showsUnread?: boolean
}

export interface RoleMeta {
  label: string
  homePath: string
  nav: NavItem[]
}

/**
 * Where each role lands and what its navigation offers. Frontend role checks
 * are for user experience only; the API enforces the real permissions.
 */
export const roleMeta: Record<Role, RoleMeta> = {
  STUDENT: {
    label: 'Student',
    homePath: '/student',
    nav: [
      { label: 'Overview', to: '/student', icon: LayoutDashboard, available: true },
      { label: 'Notifications', to: '/student/notifications', icon: Bell, available: true, showsUnread: true },
      { label: 'Exit requests', to: '/student/exits', icon: DoorOpen, available: true },
      { label: 'My gate pass', to: '/student/pass', icon: QrCode, available: true },
      { label: 'Doctors', to: '/student/doctors', icon: Stethoscope, available: true },
      { label: 'Appointments', to: '/student/appointments', icon: CalendarClock, available: true },
    ],
  },
  WARDEN: {
    label: 'Warden',
    homePath: '/warden',
    nav: [
      { label: 'Overview', to: '/warden', icon: LayoutDashboard, available: true },
      { label: 'Notifications', to: '/warden/notifications', icon: Bell, available: true, showsUnread: true },
      { label: 'Exit requests', to: '/warden/requests', icon: ClipboardList, available: true },
      { label: 'After-curfew alerts', to: '/warden/alerts', icon: BellRing, available: true },
    ],
  },
  GATE_SECURITY: {
    label: 'Gate security',
    homePath: '/security',
    nav: [
      { label: 'Overview', to: '/security', icon: LayoutDashboard, available: true },
      { label: 'Notifications', to: '/security/notifications', icon: Bell, available: true, showsUnread: true },
      { label: 'Verify a pass', to: '/security/verify', icon: ScanLine, available: true },
      { label: 'Movement log', to: '/security/log', icon: History, available: true },
    ],
  },
  DOCTOR: {
    label: 'MC doctor',
    homePath: '/doctor',
    nav: [
      { label: 'Overview', to: '/doctor', icon: LayoutDashboard, available: true },
      { label: 'Notifications', to: '/doctor/notifications', icon: Bell, available: true, showsUnread: true },
      { label: 'Appointment requests', to: '/doctor/requests', icon: ClipboardList, available: true },
      { label: 'My availability', to: '/doctor/availability', icon: CalendarClock, available: true },
    ],
  },
  ADMIN: {
    label: 'Administrator',
    homePath: '/manage',
    nav: [
      { label: 'Overview', to: '/manage', icon: LayoutDashboard, available: true },
      { label: 'Notifications', to: '/manage/notifications', icon: Bell, available: true, showsUnread: true },
      { label: 'Users and demo data', to: '/admin/', icon: Users, available: true, external: true },
      { label: 'Audit log', to: '/manage/audit', icon: ShieldCheck, available: true },
    ],
  },
}

/**
 * Validate a post-login redirect target. Only same-app paths are allowed, so a
 * crafted ?next= link can't send someone to another site after signing in.
 */
export function safeRedirectPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null
  if (next.startsWith('/login')) return null
  return next
}

/** Whether a role may open a given in-app path (based on its home section). */
export function canRoleOpen(role: Role, path: string): boolean {
  const home = roleMeta[role].homePath
  return path === home || path.startsWith(`${home}/`)
}

/**
 * Where to go after signing in: the ?next= target when it is safe and belongs
 * to this role, otherwise the role's home. Used by the login page and by the
 * guard that redirects signed-in users away from /login, so both agree.
 */
export function postLoginPath(role: Role, next: string | null | undefined): string {
  const safe = safeRedirectPath(next)
  return safe && canRoleOpen(role, safe) ? safe : roleMeta[role].homePath
}
