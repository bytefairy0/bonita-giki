import { BellRing, Check, LoaderCircle, MoonStar } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAcknowledgeAlert, useCurfewAlerts } from '@/features/healthcare/queries'
import { formatDateTime } from '@/lib/format'

/** Who needs an MC visit after curfew. By design there is no reason or doctor here. */
export default function CurfewAlertsPage() {
  const alerts = useCurfewAlerts()
  const acknowledge = useAcknowledgeAlert()

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Healthcare"
        title="After-curfew MC visits"
        description="Students in your hostel who need to visit the Medical Center after curfew. Medical details stay with the doctor."
      />
      {alerts.isPending ? (
        <LoadingBlock label="Loading alerts…" />
      ) : alerts.isError ? (
        <ErrorBlock error={alerts.error} onRetry={() => void alerts.refetch()} />
      ) : alerts.data.results.length === 0 ? (
        <EmptyState icon={BellRing} title="No after-curfew visits">
          When a student books an MC visit after curfew, it appears here.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {alerts.data.results.map((alert) => (
            <li key={alert.id} className="flex flex-col gap-4 rounded-3xl bg-brand-surface p-5 shadow-soft sm:flex-row sm:items-center">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-sand text-brand-brown">
                <MoonStar className="size-5" aria-hidden="true" />
              </span>
              <div className="flex-1">
                <p className="font-semibold">
                  {alert.student_name} <span className="font-normal text-muted-foreground">· {alert.registration_no} · room {alert.room_no}</span>
                </p>
                <p className="text-sm text-muted-foreground">MC visit around {formatDateTime(alert.visit_time)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {alert.visit_cancelled && <Badge variant="outline">Visit cancelled</Badge>}
                {alert.is_acknowledged ? (
                  <Badge variant="sand">Seen {alert.acknowledged_at ? formatDateTime(alert.acknowledged_at) : ''}</Badge>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => acknowledge.mutate(alert.id)}
                    disabled={acknowledge.isPending}
                    aria-label={`Mark as seen: ${alert.student_name}`}
                  >
                    {acknowledge.isPending && acknowledge.variables === alert.id ? (
                      <LoaderCircle className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Check aria-hidden="true" />
                    )}
                    Mark as seen
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {acknowledge.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {acknowledge.error.message}
        </p>
      )}
    </div>
  )
}
