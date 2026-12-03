import { Link } from 'react-router'
import { ChevronRight, MoonStar } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatDateTime } from '@/lib/format'
import type { Appointment } from '@/types/healthcare'
import { appointmentStatusMeta } from './status'

/** List row. `audience` decides whose name is the headline. */
export function AppointmentCard({ appointment, to, audience }: { appointment: Appointment; to: string; audience: 'student' | 'doctor' }) {
  const meta = appointmentStatusMeta[appointment.status]
  return (
    <Link
      to={to}
      className="group flex items-center gap-4 rounded-3xl bg-brand-surface p-5 shadow-soft ring-1 ring-brand-brown-dark/5 transition hover:-translate-y-0.5 hover:shadow-lift focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={meta.tone}>{meta.label}</Badge>
          {appointment.is_after_curfew && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-brown">
              <MoonStar className="size-3.5" aria-hidden="true" />
              After curfew
            </span>
          )}
        </div>
        <p className="font-semibold">
          {audience === 'student' ? appointment.doctor.name : appointment.student.full_name}
          <span className="font-normal text-muted-foreground">
            {' '}· {audience === 'student' ? appointment.doctor.specialty : appointment.student.registration_no}
          </span>
        </p>
        <p className="text-sm text-muted-foreground">{formatDateTime(appointment.preferred_time)}</p>
      </div>
      <ChevronRight className="size-5 shrink-0 text-brand-brown-muted transition group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
    </Link>
  )
}
