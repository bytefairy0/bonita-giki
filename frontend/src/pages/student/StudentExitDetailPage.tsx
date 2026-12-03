import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, CircleCheck, MessageSquareQuote } from 'lucide-react'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock, NotFoundBlock } from '@/components/common/QueryStatus'
import { Button } from '@/components/ui/button'
import { ExitStatusBadge } from '@/features/exits/ExitStatusBadge'
import { ExitTimeline } from '@/features/exits/ExitTimeline'
import { GatePassCard } from '@/features/exits/GatePassCard'
import { useCancelExitRequest, useExitRequest } from '@/features/exits/queries'
import { canCancel, displayStatus, exitStatusMeta, hasUsablePass } from '@/features/exits/status'
import { formatDateTime } from '@/lib/format'
import { ApiError } from '@/services/apiClient'

export default function StudentExitDetailPage() {
  const id = Number(useParams().id)
  const justSent = Boolean((useLocation().state as { justSent?: boolean } | null)?.justSent)
  const request = useExitRequest(id)
  const cancel = useCancelExitRequest()

  if (!Number.isInteger(id) || id < 1) return <NotFoundBlock backTo="/student/exits" backLabel="Back to your requests" />
  if (request.isPending) return <LoadingBlock label="Loading request…" />
  if (request.isError) {
    if (request.error instanceof ApiError && request.error.status === 404) {
      return <NotFoundBlock backTo="/student/exits" backLabel="Back to your requests" />
    }
    return <ErrorBlock error={request.error} onRetry={() => void request.refetch()} />
  }
  const data = request.data

  return (
    <div className="flex flex-col gap-8">
      <Link to="/student/exits" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-brand-brown hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All requests
      </Link>

      {justSent && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-brand-pink/25 p-4 font-medium text-brand-brown-dark">
          <CircleCheck className="size-5 shrink-0" aria-hidden="true" />
          Request sent. We’ll update this page as it moves along.
        </p>
      )}

      <PageHeader
        eyebrow={`Request #${data.id}`}
        title={data.destination}
        description={displayStatus(data).label === exitStatusMeta[data.status].label ? exitStatusMeta[data.status].hint : undefined}
        actions={<ExitStatusBadge request={data} className="h-7 px-3 text-sm" />}
      />

      <div className="grid gap-8 lg:grid-cols-[1fr_minmax(0,24rem)]">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="trip" className="rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
            <h2 id="trip" className="font-sans text-sm font-bold tracking-wide text-brand-brown uppercase">
              Trip
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-muted-foreground">Leaving</dt>
                <dd className="font-semibold">{formatDateTime(data.departure_time)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Back by</dt>
                <dd className="font-semibold">{formatDateTime(data.expected_return_time)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm text-muted-foreground">Reason</dt>
                <dd className="font-medium whitespace-pre-line">{data.reason}</dd>
              </div>
              {data.guardian_reasons.length > 0 && (
                <div className="sm:col-span-2">
                  <dt className="text-sm text-muted-foreground">Why your guardian is asked</dt>
                  <dd className="font-medium">{data.guardian_reasons.join(' · ')}</dd>
                </div>
              )}
            </dl>
            {data.warden_remarks && (
              <blockquote className="mt-6 flex gap-3 rounded-2xl bg-brand-sand/70 p-4">
                <MessageSquareQuote className="mt-0.5 size-5 shrink-0 text-brand-brown" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-brand-brown">Warden’s remarks</p>
                  <p>{data.warden_remarks}</p>
                </div>
              </blockquote>
            )}
          </section>

          <section aria-labelledby="progress" className="rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
            <h2 id="progress" className="mb-5 font-sans text-sm font-bold tracking-wide text-brand-brown uppercase">
              Progress
            </h2>
            <ExitTimeline request={data} />
          </section>

          {canCancel(data) && (
            <div>
              <ConfirmDialog
                trigger={<Button variant="outline">Cancel this request</Button>}
                title="Cancel this request?"
                description={
                  data.status === 'APPROVED'
                    ? 'Your gate pass will stop working. You can send a new request later.'
                    : 'The warden will no longer see it. You can send a new request later.'
                }
                confirmLabel="Yes, cancel it"
                pending={cancel.isPending}
                error={cancel.error?.message}
                onConfirm={() => cancel.mutateAsync(data.id)}
              />
            </div>
          )}
        </div>

        {hasUsablePass(data) && (
          <div className="lg:sticky lg:top-8 lg:self-start">
            <GatePassCard request={data} />
          </div>
        )}
      </div>
    </div>
  )
}
