import { Link } from 'react-router'
import { CalendarClock, DoorOpen, Plus, QrCode, Stethoscope } from 'lucide-react'
import { AppointmentCard } from '@/features/healthcare/AppointmentCard'
import { useAppointments } from '@/features/healthcare/queries'
import { useAuth } from '@/hooks/useAuth'
import { EmergencyNotice } from '@/components/common/EmergencyNotice'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Button } from '@/components/ui/button'
import { ExitRequestCard } from '@/features/exits/ExitRequestCard'
import { useExitRequests } from '@/features/exits/queries'
import { hasUsablePass } from '@/features/exits/status'
import type { StudentProfile } from '@/types/auth'
import { DashboardHome, SummaryList } from '../DashboardHome'

function LatestExit() {
  const requests = useExitRequests()
  if (requests.isPending) return <LoadingBlock label="Loading your exit requests…" />
  if (requests.isError) return <ErrorBlock error={requests.error} onRetry={() => void requests.refetch()} />

  const latest = requests.data.results[0]
  const passReady = requests.data.results.some(hasUsablePass)
  return (
    <section aria-labelledby="exit-summary" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="exit-summary" className="text-2xl font-semibold">
          Leaving campus
        </h2>
        <div className="flex flex-wrap gap-2">
          {passReady && (
            <Button asChild variant="accent">
              <Link to="/student/pass">
                <QrCode aria-hidden="true" />
                Show my gate pass
              </Link>
            </Button>
          )}
          <Button asChild>
            <Link to="/student/exits/new">
              <Plus aria-hidden="true" />
              New exit request
            </Link>
          </Button>
        </div>
      </div>
      {latest ? (
        <>
          <ExitRequestCard request={latest} to={`/student/exits/${latest.id}`} />
          {requests.data.count > 1 && (
            <Link to="/student/exits" className="w-fit text-sm font-semibold text-brand-brown hover:underline">
              See all {requests.data.count} requests
            </Link>
          )}
        </>
      ) : (
        <EmptyState icon={DoorOpen} title="No exit requests yet">
          Send a request here when you need to leave campus, and follow it until you’re back.
        </EmptyState>
      )}
    </section>
  )
}

function LatestAppointment() {
  const appointments = useAppointments()
  if (appointments.isPending) return <LoadingBlock label="Loading your appointments…" />
  if (appointments.isError) return <ErrorBlock error={appointments.error} onRetry={() => void appointments.refetch()} />
  const latest = appointments.data.results[0]
  return (
    <section aria-labelledby="health-summary" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="health-summary" className="text-2xl font-semibold">
          Medical Center
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/student/doctors">
              <Stethoscope aria-hidden="true" />
              See doctors
            </Link>
          </Button>
          <Button asChild variant="brand">
            <Link to="/student/appointments/new">
              <CalendarClock aria-hidden="true" />
              Request appointment
            </Link>
          </Button>
        </div>
      </div>
      {latest ? (
        <AppointmentCard appointment={latest} to={`/student/appointments/${latest.id}`} audience="student" />
      ) : (
        <EmptyState icon={CalendarClock} title="No appointment requests yet">
          Request a consultation with an MC doctor, including after curfew.
        </EmptyState>
      )}
    </section>
  )
}

export default function StudentDashboard() {
  const { user } = useAuth()
  const profile = user?.profile as StudentProfile | null

  return (
    <DashboardHome
      summary={
        profile ? (
          <SummaryList
            items={[
              ['Registration no.', profile.registration_no],
              ['Hostel', profile.hostel.name],
              ['Room', profile.room_no],
            ]}
          />
        ) : (
          <p className="text-muted-foreground">Your student profile hasn’t been set up yet. Please contact the hostel office.</p>
        )
      }
      upcoming={[]}
    >
      {profile && <LatestExit />}
      {profile && <LatestAppointment />}
      <EmergencyNotice className="mt-0" />
    </DashboardHome>
  )
}
