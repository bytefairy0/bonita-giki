import { History, LogIn, LogOut } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Badge } from '@/components/ui/badge'
import { useRecentMovements } from '@/features/gate/queries'
import { formatDateTime } from '@/lib/format'

export default function MovementLogPage() {
  const movements = useRecentMovements()

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Gate security" title="Movement log" description="Exits and returns from the last 24 hours. Updates every 30 seconds." />
      {movements.isPending ? (
        <LoadingBlock label="Loading the log…" />
      ) : movements.isError ? (
        <ErrorBlock error={movements.error} onRetry={() => void movements.refetch()} />
      ) : movements.data.results.length === 0 ? (
        <EmptyState icon={History} title="Quiet so far">
          No exits or returns in the last 24 hours.
        </EmptyState>
      ) : (
        <div role="region" aria-label="Movement log table" tabIndex={0} className="overflow-x-auto rounded-[2rem] bg-brand-surface shadow-soft focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:outline-none">
          <table className="w-full min-w-[36rem] text-left">
            <caption className="sr-only">Gate movements in the last 24 hours, newest first</caption>
            <thead className="border-b border-brand-sand text-sm text-muted-foreground">
              <tr>
                <th scope="col" className="px-6 py-4 font-semibold">Time</th>
                <th scope="col" className="px-6 py-4 font-semibold">Student</th>
                <th scope="col" className="px-6 py-4 font-semibold">Movement</th>
                <th scope="col" className="px-6 py-4 font-semibold">How</th>
              </tr>
            </thead>
            <tbody>
              {movements.data.results.map((movement) => (
                <tr key={movement.id} className="border-b border-brand-sand/70 last:border-0">
                  <td className="px-6 py-4 whitespace-nowrap">{formatDateTime(movement.recorded_at)}</td>
                  <td className="px-6 py-4">
                    <span className="font-semibold">{movement.student_name}</span>
                    <span className="block font-mono text-sm text-muted-foreground">{movement.registration_no}</span>
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant={movement.direction === 'EXIT' ? 'yellow' : 'sand'}>
                      {movement.direction === 'EXIT' ? <LogOut aria-hidden="true" /> : <LogIn aria-hidden="true" />}
                      {movement.direction_label}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-sm">{movement.method === 'SCAN' ? 'QR scan' : 'Typed code'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
