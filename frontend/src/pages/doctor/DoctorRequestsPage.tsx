import { useSearchParams } from 'react-router'
import { ClipboardList } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AppointmentCard } from '@/features/healthcare/AppointmentCard'
import { useAppointments } from '@/features/healthcare/queries'
import type { AppointmentFilters } from '@/services/healthcareService'

const views = {
  waiting: { label: 'Waiting', filters: { status: ['REQUESTED'] }, empty: 'No requests waiting for you.' },
  curfew: { label: 'After curfew', filters: { status: ['REQUESTED'], afterCurfew: true }, empty: 'No after-curfew requests waiting.' },
  accepted: { label: 'Accepted', filters: { status: ['ACCEPTED'] }, empty: 'No accepted appointments.' },
  all: { label: 'All', filters: {}, empty: 'No requests yet.' },
} satisfies Record<string, { label: string; filters: AppointmentFilters; empty: string }>
type View = keyof typeof views

function RequestList({ view }: { view: View }) {
  const appointments = useAppointments(views[view].filters)
  if (appointments.isPending) return <LoadingBlock label="Loading requests…" />
  if (appointments.isError) return <ErrorBlock error={appointments.error} onRetry={() => void appointments.refetch()} />
  if (appointments.data.results.length === 0) {
    return <EmptyState icon={ClipboardList} title="All clear">{views[view].empty}</EmptyState>
  }
  return (
    <ul className="flex flex-col gap-3">
      {appointments.data.results.map((a) => (
        <li key={a.id}>
          <AppointmentCard appointment={a} to={`/doctor/requests/${a.id}`} audience="doctor" />
        </li>
      ))}
    </ul>
  )
}

export default function DoctorRequestsPage() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('view') as View
  const view: View = raw in views ? raw : 'waiting'
  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Healthcare" title="Appointment requests" description="Requests addressed to you. The soonest waiting request is first." />
      <Tabs value={view} onValueChange={(value) => setParams({ view: value }, { replace: true })}>
        <TabsList className="flex-wrap">
          {(Object.keys(views) as View[]).map((key) => (
            <TabsTrigger key={key} value={key}>
              {views[key].label}
            </TabsTrigger>
          ))}
        </TabsList>
        {(Object.keys(views) as View[]).map((key) => (
          <TabsContent key={key} value={key} className="mt-6">
            <RequestList view={key} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
