import { useState } from 'react'
import { Link } from 'react-router'
import { DoorOpen, Plus } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { FilterTabs } from '@/components/common/FilterTabs'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Button } from '@/components/ui/button'
import { ExitRequestCard } from '@/features/exits/ExitRequestCard'
import { useExitRequests } from '@/features/exits/queries'
import type { ExitStatus } from '@/types/exits'

const FILTERS = {
  all: { label: 'All', status: [] as ExitStatus[] },
  open: { label: 'Open', status: ['PENDING_GUARDIAN', 'PENDING_WARDEN', 'APPROVED'] as ExitStatus[] },
  past: { label: 'Past', status: ['COMPLETED', 'REJECTED', 'CANCELLED'] as ExitStatus[] },
}
type Filter = keyof typeof FILTERS

export default function StudentExitsPage() {
  const [filter, setFilter] = useState<Filter>('all')
  const requests = useExitRequests(filter === 'all' ? {} : { status: FILTERS[filter].status })

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Exit assistance"
        title="Your exit requests"
        description="Follow each request from sending to coming back. New updates appear here automatically."
        actions={
          <Button asChild size="lg">
            <Link to="/student/exits/new">
              <Plus aria-hidden="true" />
              New request
            </Link>
          </Button>
        }
      />

      <FilterTabs
        label="Show requests"
        value={filter}
        onChange={setFilter}
        options={(Object.keys(FILTERS) as Filter[]).map((key) => ({ value: key, label: FILTERS[key].label }))}
      />

      {requests.isPending ? (
        <LoadingBlock label="Loading your requests…" />
      ) : requests.isError ? (
        <ErrorBlock error={requests.error} onRetry={() => void requests.refetch()} />
      ) : requests.data.results.length === 0 && filter !== 'all' ? (
        <EmptyState icon={DoorOpen} title={filter === 'open' ? 'No open requests' : 'No past requests'} />
      ) : requests.data.results.length === 0 ? (
        <EmptyState
          icon={DoorOpen}
          title="No requests yet"
          action={
            <Button asChild variant="brand">
              <Link to="/student/exits/new">Make your first request</Link>
            </Button>
          }
        >
          When you need to leave campus, send a request here instead of visiting the warden’s office.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {requests.data.results.map((request) => (
            <li key={request.id}>
              <ExitRequestCard request={request} to={`/student/exits/${request.id}`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
