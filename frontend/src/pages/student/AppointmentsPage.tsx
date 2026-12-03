import { useState } from 'react'
import { Link } from 'react-router'
import { CalendarClock, Plus } from 'lucide-react'
import { EmergencyNotice } from '@/components/common/EmergencyNotice'
import { EmptyState } from '@/components/common/EmptyState'
import { FilterTabs } from '@/components/common/FilterTabs'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Button } from '@/components/ui/button'
import { AppointmentCard } from '@/features/healthcare/AppointmentCard'
import { useAppointments } from '@/features/healthcare/queries'
import type { AppointmentStatus } from '@/types/healthcare'

const FILTERS = {
  all: { label: 'All', status: [] as AppointmentStatus[] },
  open: { label: 'Open', status: ['REQUESTED', 'ACCEPTED'] as AppointmentStatus[] },
  past: { label: 'Past', status: ['DEFERRED', 'REDIRECTED', 'CANCELLED'] as AppointmentStatus[] },
}
type Filter = keyof typeof FILTERS

export default function AppointmentsPage() {
  const [filter, setFilter] = useState<Filter>('all')
  const appointments = useAppointments(filter === 'all' ? {} : { status: FILTERS[filter].status })
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Healthcare"
        title="Your appointments"
        description="Requests to MC doctors and their replies. Private between you and the doctor."
        actions={
          <Button asChild size="lg">
            <Link to="/student/appointments/new">
              <Plus aria-hidden="true" />
              New request
            </Link>
          </Button>
        }
      />
      <FilterTabs
        label="Show appointments"
        value={filter}
        onChange={setFilter}
        options={(Object.keys(FILTERS) as Filter[]).map((key) => ({ value: key, label: FILTERS[key].label }))}
      />
      {appointments.isPending ? (
        <LoadingBlock label="Loading your appointments…" />
      ) : appointments.isError ? (
        <ErrorBlock error={appointments.error} onRetry={() => void appointments.refetch()} />
      ) : appointments.data.results.length === 0 && filter !== 'all' ? (
        <EmptyState icon={CalendarClock} title={filter === 'open' ? 'No open requests' : 'No past requests'} />
      ) : appointments.data.results.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No appointment requests yet"
          action={
            <Button asChild variant="brand">
              <Link to="/student/doctors">See the doctors</Link>
            </Button>
          }
        >
          Pick a doctor and a time, including after curfew, and they’ll reply here.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {appointments.data.results.map((a) => (
            <li key={a.id}>
              <AppointmentCard appointment={a} to={`/student/appointments/${a.id}`} audience="student" />
            </li>
          ))}
        </ul>
      )}
      <EmergencyNotice className="mt-0" headingLevel={2} />
    </div>
  )
}
