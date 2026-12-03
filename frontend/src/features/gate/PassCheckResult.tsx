import { CircleCheckBig, LoaderCircle, LogIn, LogOut, OctagonX, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { PassCheck } from '@/types/exits'

/**
 * The guard's verdict screen: a big, colour-coded answer first, then the
 * identity details to compare with the student's card. Never shows the reason.
 */
export function PassCheckResult({
  check,
  onRecord,
  recording,
}: {
  check: PassCheck
  onRecord: () => void
  recording: boolean
}) {
  const action = check.allowed_action
  const allowed = action !== null
  const Verdict = allowed ? CircleCheckBig : OctagonX

  return (
    <section
      aria-labelledby="verdict"
      className={cn(
        'flex flex-col gap-6 rounded-[2rem] p-6 shadow-lift ring-4 sm:p-8',
        allowed ? 'bg-brand-surface ring-success/70' : 'bg-brand-surface ring-destructive/70',
      )}
    >
      <div className="flex items-start gap-4">
        <span
          className={cn(
            'grid size-14 shrink-0 place-items-center rounded-full text-white',
            allowed ? 'bg-success' : 'bg-destructive',
          )}
        >
          <Verdict className="size-7" aria-hidden="true" />
        </span>
        <div>
          <h2 id="verdict" className="text-3xl font-semibold">
            {action === 'EXIT' ? 'Allow exit' : action === 'RETURN' ? 'Allow return' : 'Do not allow'}
          </h2>
          <p className="mt-1 text-muted-foreground">
            {allowed ? 'Check the name and registration number against the student’s card.' : check.blocked?.message}
          </p>
        </div>
      </div>

      {check.is_overdue && (
        <p className="flex items-center gap-2 rounded-2xl bg-brand-yellow/30 p-3 font-medium text-brand-brown-dark">
          <TriangleAlert className="size-5 shrink-0" aria-hidden="true" />
          Late: expected back {formatDateTime(check.expected_return_time)}
        </p>
      )}

      <dl className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="text-sm text-muted-foreground">Student</dt>
          <dd className="text-2xl font-semibold">{check.student.full_name}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Registration no.</dt>
          <dd className="font-mono text-lg font-semibold">{check.student.registration_no}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Hostel</dt>
          <dd className="font-semibold">{check.student.hostel}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Destination</dt>
          <dd className="font-semibold">{check.destination}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Pass</dt>
          <dd className="font-semibold">
            <span className="font-mono">{check.short_code}</span> · {check.status_label}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Leave between</dt>
          <dd className="font-semibold">
            {formatDateTime(check.valid_from)} – {formatDateTime(check.valid_until)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Back by</dt>
          <dd className="font-semibold">{formatDateTime(check.expected_return_time)}</dd>
        </div>
        {check.exited_at && (
          <div>
            <dt className="text-sm text-muted-foreground">Left at</dt>
            <dd className="font-semibold">{formatDateTime(check.exited_at)}</dd>
          </div>
        )}
        {check.returned_at && (
          <div>
            <dt className="text-sm text-muted-foreground">Returned at</dt>
            <dd className="font-semibold">{formatDateTime(check.returned_at)}</dd>
          </div>
        )}
      </dl>

      {allowed && (
        <Button size="lg" onClick={onRecord} disabled={recording} className="w-full sm:w-auto">
          {recording ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : action === 'EXIT' ? (
            <LogOut aria-hidden="true" />
          ) : (
            <LogIn aria-hidden="true" />
          )}
          {action === 'EXIT' ? 'Record exit' : 'Record return'}
        </Button>
      )}
    </section>
  )
}
