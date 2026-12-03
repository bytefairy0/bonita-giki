import { Link, useParams } from 'react-router'
import { ArrowLeft, MessageSquareQuote, MoonStar } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock, NotFoundBlock } from '@/components/common/QueryStatus'
import { Badge } from '@/components/ui/badge'
import { AppointmentDecisionPanel } from '@/features/healthcare/AppointmentDecisionPanel'
import { useAppointment } from '@/features/healthcare/queries'
import { appointmentStatusMeta } from '@/features/healthcare/status'
import { formatDateTime } from '@/lib/format'
import { ApiError } from '@/services/apiClient'

export default function DoctorRequestPage() {
  const id = Number(useParams().id)
  const appointment = useAppointment(id)
  const back = <NotFoundBlock backTo="/doctor/requests" backLabel="Back to requests" />

  if (!Number.isInteger(id) || id < 1) return back
  if (appointment.isPending) return <LoadingBlock label="Loading request…" />
  if (appointment.isError) {
    if (appointment.error instanceof ApiError && appointment.error.status === 404) return back
    return <ErrorBlock error={appointment.error} onRetry={() => void appointment.refetch()} />
  }
  const data = appointment.data
  const meta = appointmentStatusMeta[data.status]

  return (
    <div className="flex flex-col gap-8">
      <Link to="/doctor/requests" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-brand-brown hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to requests
      </Link>
      <PageHeader
        eyebrow={`Request #${data.id} · sent ${formatDateTime(data.created_at)}`}
        title={data.student.full_name}
        description={`${data.student.registration_no} · ${data.student.hostel}, room ${data.student.room_no}`}
        actions={<Badge variant={meta.tone} className="h-7 px-3 text-sm">{meta.label}</Badge>}
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_minmax(0,26rem)]">
        <section aria-labelledby="request" className="rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
          <h2 id="request" className="font-sans text-sm font-bold tracking-wide text-brand-brown uppercase">
            Request
          </h2>
          <dl className="mt-4 grid gap-4">
            <div>
              <dt className="text-sm text-muted-foreground">Preferred time</dt>
              <dd className="text-lg font-semibold">{formatDateTime(data.preferred_time)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Reason</dt>
              <dd className="font-medium whitespace-pre-line">{data.reason}</dd>
            </div>
          </dl>
          {data.is_after_curfew && (
            <p className="mt-6 flex gap-2 rounded-2xl bg-brand-sand/80 p-4 text-sm text-brand-brown-dark">
              <MoonStar className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              After curfew: the student’s on-duty warden has been told a visit is needed (not why).
            </p>
          )}
          {data.doctor_response && (
            <blockquote className="mt-6 flex gap-3 rounded-2xl bg-brand-pink/20 p-4">
              <MessageSquareQuote className="mt-0.5 size-5 shrink-0 text-brand-brown" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-brand-brown">Your reply</p>
                <p>{data.doctor_response}</p>
              </div>
            </blockquote>
          )}
        </section>
        {data.status === 'REQUESTED' && (
          <div className="lg:sticky lg:top-8 lg:self-start">
            <AppointmentDecisionPanel appointment={data} />
          </div>
        )}
      </div>
    </div>
  )
}
