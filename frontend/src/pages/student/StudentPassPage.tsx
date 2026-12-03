import { Link } from 'react-router'
import { QrCode } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Button } from '@/components/ui/button'
import { GatePassCard } from '@/features/exits/GatePassCard'
import { useExitRequests } from '@/features/exits/queries'
import { hasUsablePass } from '@/features/exits/status'
import { formatTrip } from '@/lib/format'

/** Quick access to the pass the student needs at the gate right now. */
export default function StudentPassPage() {
  const approved = useExitRequests({ status: ['APPROVED'] })

  if (approved.isPending) return <LoadingBlock label="Looking for your pass…" />
  if (approved.isError) return <ErrorBlock error={approved.error} onRetry={() => void approved.refetch()} />

  // Soonest trip first: a student who is out needs the pass for coming back.
  const usable = approved.data.results
    .filter(hasUsablePass)
    .sort((a, b) => a.departure_time.localeCompare(b.departure_time))
  const current = usable[0]

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Exit assistance" title="My gate pass" description="Show this at the gate when you leave and when you come back." />
      {current ? (
        <div className="mx-auto flex w-full max-w-sm flex-col gap-4">
          <p className="text-center font-semibold">
            {current.destination}
            <span className="block text-sm font-normal text-muted-foreground">
              {formatTrip(current.departure_time, current.expected_return_time)}
            </span>
          </p>
          <GatePassCard request={current} />
          {usable.length > 1 && (
            <p className="text-center text-sm text-muted-foreground">
              You have {usable.length - 1} more approved trip{usable.length > 2 ? 's' : ''}.{' '}
              <Link to="/student/exits" className="font-semibold text-brand-brown underline">
                See all
              </Link>
            </p>
          )}
        </div>
      ) : (
        <EmptyState
          icon={QrCode}
          title="No active gate pass"
          action={
            <Button asChild variant="brand">
              <Link to="/student/exits/new">Request to leave campus</Link>
            </Button>
          }
        >
          A pass appears here as soon as your warden approves a request.
        </EmptyState>
      )}
    </div>
  )
}
