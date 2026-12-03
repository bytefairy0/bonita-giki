import { lazy } from 'react'
import type { RouteObject } from 'react-router'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { LandingPage } from '@/pages/public/LandingPage'
import { NotFoundPage } from '@/pages/public/NotFoundPage'
import { AuthRoot, RedirectIfAuthenticated, RequireAuth, RequireRole } from './guards'

// Split into their own chunks so the public landing page stays light: visitors
// don't download the sign-in form libraries or any dashboard code.
const LoginPage = lazy(() => import('@/pages/public/LoginPage').then((m) => ({ default: m.LoginPage })))
const DashboardLayout = lazy(() =>
  import('@/components/layout/DashboardLayout').then((m) => ({ default: m.DashboardLayout })),
)
const StudentDashboard = lazy(() => import('@/pages/student/StudentDashboard'))
const WardenDashboard = lazy(() => import('@/pages/warden/WardenDashboard'))
const SecurityDashboard = lazy(() => import('@/pages/security/SecurityDashboard'))
const DoctorDashboard = lazy(() => import('@/pages/doctor/DoctorDashboard'))
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'))
const StudentExitsPage = lazy(() => import('@/pages/student/StudentExitsPage'))
const NewExitRequestPage = lazy(() => import('@/pages/student/NewExitRequestPage'))
const StudentExitDetailPage = lazy(() => import('@/pages/student/StudentExitDetailPage'))
const StudentPassPage = lazy(() => import('@/pages/student/StudentPassPage'))
const WardenQueuePage = lazy(() => import('@/pages/warden/WardenQueuePage'))
const WardenRequestPage = lazy(() => import('@/pages/warden/WardenRequestPage'))
const VerifyPassPage = lazy(() => import('@/pages/security/VerifyPassPage'))
const MovementLogPage = lazy(() => import('@/pages/security/MovementLogPage'))
const DoctorsPage = lazy(() => import('@/pages/student/DoctorsPage'))
const AppointmentsPage = lazy(() => import('@/pages/student/AppointmentsPage'))
const NewAppointmentPage = lazy(() => import('@/pages/student/NewAppointmentPage'))
const AppointmentDetailPage = lazy(() => import('@/pages/student/AppointmentDetailPage'))
const DoctorRequestsPage = lazy(() => import('@/pages/doctor/DoctorRequestsPage'))
const DoctorRequestPage = lazy(() => import('@/pages/doctor/DoctorRequestPage'))
const AvailabilityPage = lazy(() => import('@/pages/doctor/AvailabilityPage'))
const CurfewAlertsPage = lazy(() => import('@/pages/warden/CurfewAlertsPage'))
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage'))
const AuditLogPage = lazy(() => import('@/pages/admin/AuditLogPage'))
const GuardianConfirmPage = lazy(() => import('@/pages/guardian/GuardianConfirmPage'))

/**
 * Route table. Kept separate from the router instance so tests can mount it in
 * a memory router. Role checks here are UX only; the API enforces access.
 */
export const routes: RouteObject[] = [
  {
    element: <AuthRoot />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <LandingPage /> },
          // Public: guardians have no account, the link token is the credential.
          { path: 'guardian/confirm/:token', element: <GuardianConfirmPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <RedirectIfAuthenticated />,
        children: [{ path: 'login', element: <LoginPage /> }],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <DashboardLayout />,
            children: [
              {
                path: 'student',
                element: <RequireRole roles={['STUDENT']} />,
                children: [
                  { index: true, element: <StudentDashboard /> },
                  { path: 'notifications', element: <NotificationsPage /> },
                  { path: 'exits', element: <StudentExitsPage /> },
                  { path: 'exits/new', element: <NewExitRequestPage /> },
                  { path: 'exits/:id', element: <StudentExitDetailPage /> },
                  { path: 'pass', element: <StudentPassPage /> },
                  { path: 'doctors', element: <DoctorsPage /> },
                  { path: 'appointments', element: <AppointmentsPage /> },
                  { path: 'appointments/new', element: <NewAppointmentPage /> },
                  { path: 'appointments/:id', element: <AppointmentDetailPage /> },
                ],
              },
              {
                path: 'warden',
                element: <RequireRole roles={['WARDEN']} />,
                children: [
                  { index: true, element: <WardenDashboard /> },
                  { path: 'notifications', element: <NotificationsPage /> },
                  { path: 'requests', element: <WardenQueuePage /> },
                  { path: 'requests/:id', element: <WardenRequestPage /> },
                  { path: 'alerts', element: <CurfewAlertsPage /> },
                ],
              },
              {
                path: 'security',
                element: <RequireRole roles={['GATE_SECURITY']} />,
                children: [
                  { index: true, element: <SecurityDashboard /> },
                  { path: 'notifications', element: <NotificationsPage /> },
                  { path: 'verify', element: <VerifyPassPage /> },
                  { path: 'log', element: <MovementLogPage /> },
                ],
              },
              {
                path: 'doctor',
                element: <RequireRole roles={['DOCTOR']} />,
                children: [
                  { index: true, element: <DoctorDashboard /> },
                  { path: 'notifications', element: <NotificationsPage /> },
                  { path: 'requests', element: <DoctorRequestsPage /> },
                  { path: 'requests/:id', element: <DoctorRequestPage /> },
                  { path: 'availability', element: <AvailabilityPage /> },
                ],
              },
              {
                path: 'manage',
                element: <RequireRole roles={['ADMIN']} />,
                children: [
                  { index: true, element: <AdminDashboard /> },
                  { path: 'notifications', element: <NotificationsPage /> },
                  { path: 'audit', element: <AuditLogPage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]
