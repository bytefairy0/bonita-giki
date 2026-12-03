import { Link, useParams } from 'react-router'
import { ArrowLeft, MessageSquareQuote } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock, NotFoundBlock } from '@/components/common/QueryStatus'
import { DecisionPanel } from '@/features/exits/DecisionPanel'
import { ExitStatusBadge } from '@/features/exits/ExitStatusBadge'
import { ExitTimeline } from '@/features/exits/ExitTimeline'
import { useExitRequest } from '@/features/exits/queries'
import { formatDateTime } from '@/lib/format'
import { ApiError } from '@/services/apiClient'

export default function WardenRequestPage() {
  const id = Number(useParams().id)
  const request = useExitRequest(id)
  const back = <NotFoundBlock backTo="/warden/requests" backLabel="Back to the queue" />

  if (!Number.isInteger(id) || id < 1) return back
  if (request.isPending) return <LoadingBlock label="Loading request…" />
  if (request.isError) {
    if (request.error instanceof ApiError && request.error.status === 404) return back
    return <ErrorBlock error={request.error} onRetry={() => void request.refetch()} />
  }
  const data = request.data
  const pending = data.status === 'PENDING_WARDEN' || data.status === 'PENDING_GUARDIAN'

  return (
    <div className="flex flex-col gap-8">
      <Link to="/warden/requests" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-brand-brown hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to the queue
      </Link>

      <PageHeader
        eyebrow={`Request #${data.id} · sent ${formatDateTime(data.created_at)}`}
        title={data.student.full_name}
        description={`${data.student.registration_no} · Room ${data.student.room_no} · ${data.student.hostel}`}
        actions={<ExitStatusBadge request={data} className="h-7 px-3 text-sm" />}
      />

      <div className="grid gap-8 lg:grid-cols-[1fr_minmax(0,26rem)]">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="trip" className="rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
            <h2 id="trip" className="font-sans text-sm font-bold tracking-wide text-brand-brown uppercase">
              Trip
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-sm text-muted-foreground">Destination</dt>
                <dd className="text-lg font-semibold">{data.destination}</dd>
              </div>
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
                  <dt className="text-sm text-muted-foreground">Guardian check needed because</dt>
                  <dd className="font-medium">{data.guardian_reasons.join(' · ')}</dd>
                </div>
              )}
            </dl>
            {data.warden_remarks && (
              <blockquote className="mt-6 flex gap-3 rounded-2xl bg-brand-sand/70 p-4">
                <MessageSquareQuote className="mt-0.5 size-5 shrink-0 text-brand-brown" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-brand-brown">
                    Remarks by {data.reviewed_by?.full_name ?? 'warden'}
                  </p>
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
        </div>

        {pending && (
          <div className="lg:sticky lg:top-8 lg:self-start">
            <DecisionPanel request={data} />
          </div>
        )}
      </div>
    </div>
  )
}
