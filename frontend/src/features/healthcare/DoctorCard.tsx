import type { ReactNode } from 'react'
import { Stethoscope } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { Doctor } from '@/types/healthcare'
import { hhmm, scheduleByDay } from './status'

export function AvailabilityBadge({ doctor }: { doctor: Doctor }) {
  if (doctor.is_available_now) return <Badge variant="pink">Available now</Badge>
  if (doctor.on_duty_now) return <Badge variant="yellow">On duty now</Badge>
  return <Badge variant="outline">Not on duty</Badge>
}

/** Directory entry: who, what, and when they're on duty. No contact details. */
export function DoctorCard({ doctor, action }: { doctor: Doctor; action?: ReactNode }) {
  const days = scheduleByDay(doctor.availability_slots)
  return (
    <article
      aria-labelledby={`doctor-${doctor.id}`}
      className="flex h-full flex-col gap-5 rounded-[2rem] bg-brand-surface p-6 shadow-soft ring-1 ring-brand-brown-dark/5"
    >
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-pink/30 text-brand-brown-dark">
          <Stethoscope className="size-6" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h3 id={`doctor-${doctor.id}`} className="text-xl font-semibold">
            {doctor.name}
          </h3>
          <p className="text-sm text-muted-foreground">{doctor.specialty}</p>
          <AvailabilityBadge doctor={doctor} />
        </div>
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold text-brand-brown">Weekly schedule</p>
        {days.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">No regular hours listed.</p>
        ) : (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {days.map((day) => (
              <div key={day.day} className="contents">
                <dt className="font-medium">{day.name.slice(0, 3)}</dt>
                <dd className="text-muted-foreground">
                  {day.slots.map((s) => `${hhmm(s.start_time)}–${hhmm(s.end_time)}`).join(', ')}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {action}
    </article>
  )
}
