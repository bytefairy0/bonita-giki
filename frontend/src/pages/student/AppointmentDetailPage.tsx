import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, CircleCheck, MessageSquareQuote, MoonStar } from 'lucide-react'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { EmergencyNotice } from '@/components/common/EmergencyNotice'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock, NotFoundBlock } from '@/components/common/QueryStatus'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAppointment, useCancelAppointment } from '@/features/healthcare/queries'
import { appointmentStatusMeta } from '@/features/healthcare/status'
import { formatDateTime } from '@/lib/format'
import { ApiError } from '@/services/apiClient'

export default function AppointmentDetailPage() {
  const id = Number(useParams().id)
  const justSent = Boolean((useLocation().state as { justSent?: boolean } | null)?.justSent)
  const appointment = useAppointment(id)
  const cancel = useCancelAppointment()
  const back = <NotFoundBlock backTo="/student/appointments" backLabel="Back to your appointments" />

  if (!Number.isInteger(id) || id < 1) return back
  if (appointment.isPending) return <LoadingBlock label="Loading appointment…" />
  if (appointment.isError) {
    if (appointment.error instanceof ApiError && appointment.error.status === 404) return back
    return <ErrorBlock error={appointment.error} onRetry={() => void appointment.refetch()} />
  }
  const data = appointment.data
  const meta = appointmentStatusMeta[data.status]

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Link to="/student/appointments" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-brand-brown hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All appointments
      </Link>
      {justSent && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-brand-pink/25 p-4 font-medium text-brand-brown-dark">
          <CircleCheck className="size-5 shrink-0" aria-hidden="true" />
          Request sent to {data.doctor.name}.
        </p>
      )}
      <PageHeader
        eyebrow={`Appointment #${data.id}`}
        title={data.doctor.name}
        description={`${data.doctor.specialty} · ${meta.hint}`}
        actions={<Badge variant={meta.tone} className="h-7 px-3 text-sm">{meta.label}</Badge>}
      />

      <section aria-labelledby="request" className="rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
        <h2 id="request" className="font-sans text-sm font-bold tracking-wide text-brand-brown uppercase">
          Your request
        </h2>
        <dl className="mt-4 grid gap-4">
          <div>
            <dt className="text-sm text-muted-foreground">Preferred time</dt>
            <dd className="font-semibold">{formatDateTime(data.preferred_time)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Reason (private)</dt>
            <dd className="font-medium whitespace-pre-line">{data.reason}</dd>
          </div>
        </dl>
        {data.is_after_curfew && (
          <p className="mt-6 flex gap-2 rounded-2xl bg-brand-sand/80 p-4 text-sm text-brand-brown-dark">
            <MoonStar className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            After curfew: your hostel’s on-duty warden was told you need to visit the MC. They were not told why.
          </p>
        )}
        {data.doctor_response && (
          <blockquote className="mt-6 flex gap-3 rounded-2xl bg-brand-pink/20 p-4">
            <MessageSquareQuote className="mt-0.5 size-5 shrink-0 text-brand-brown" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-brand-brown">
                Reply from {data.doctor.name}
                {data.responded_at ? ` · ${formatDateTime(data.responded_at)}` : ''}
              </p>
              <p>{data.doctor_response}</p>
            </div>
          </blockquote>
        )}
      </section>

      {(data.status === 'REQUESTED' || data.status === 'ACCEPTED') && (
        <div>
          <ConfirmDialog
            trigger={<Button variant="outline">Cancel this request</Button>}
            title="Cancel this appointment?"
            description="The doctor will be told. You can send a new request later."
            confirmLabel="Yes, cancel it"
            pending={cancel.isPending}
            error={cancel.error?.message}
            onConfirm={() => cancel.mutateAsync(data.id)}
          />
        </div>
      )}
      <EmergencyNotice className="mt-0" headingLevel={2} />
    </div>
  )
}
