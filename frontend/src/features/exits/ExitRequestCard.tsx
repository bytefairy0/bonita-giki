import { Link } from 'react-router'
import { ChevronRight, MapPin, ShieldQuestion } from 'lucide-react'
import { formatTrip } from '@/lib/format'
import type { ExitRequest } from '@/types/exits'
import { ExitStatusBadge } from './ExitStatusBadge'

/** One row in a list of exit requests. Wardens also see who asked. */
export function ExitRequestCard({ request, to, showStudent = false }: { request: ExitRequest; to: string; showStudent?: boolean }) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-4 rounded-3xl bg-brand-surface p-5 shadow-soft ring-1 ring-brand-brown-dark/5 transition hover:-translate-y-0.5 hover:shadow-lift focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <ExitStatusBadge request={request} />
          {request.requires_guardian_confirmation && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-brown">
              <ShieldQuestion className="size-3.5" aria-hidden="true" />
              Guardian check
            </span>
          )}
        </div>
        {showStudent && (
          <p className="font-semibold">
            {request.student.full_name}{' '}
            <span className="font-normal text-muted-foreground">· {request.student.registration_no}</span>
          </p>
        )}
        <p className="flex items-center gap-1.5 truncate font-medium">
          <MapPin className="size-4 shrink-0 text-brand-brown-muted" aria-hidden="true" />
          <span className="truncate">{request.destination}</span>
        </p>
        <p className="text-sm text-muted-foreground">{formatTrip(request.departure_time, request.expected_return_time)}</p>
      </div>
      <ChevronRight className="size-5 shrink-0 text-brand-brown-muted transition group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
    </Link>
  )
}
