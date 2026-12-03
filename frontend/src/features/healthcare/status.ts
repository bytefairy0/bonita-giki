import type { AppointmentStatus, AvailabilitySlot } from '@/types/healthcare'

type Tone = 'pink' | 'yellow' | 'sand' | 'destructive' | 'outline'

export const appointmentStatusMeta: Record<AppointmentStatus, { label: string; tone: Tone; hint: string }> = {
  REQUESTED: { label: 'Waiting for doctor', tone: 'yellow', hint: 'The doctor will reply here.' },
  ACCEPTED: { label: 'Accepted', tone: 'pink', hint: 'Go to the Medical Center at the agreed time.' },
  DEFERRED: { label: 'Deferred', tone: 'sand', hint: 'The doctor asked for another time. See their note.' },
  REDIRECTED: { label: 'Visit in person', tone: 'sand', hint: 'Please go to the Medical Center in person.' },
  CANCELLED: { label: 'Cancelled', tone: 'outline', hint: 'This request was cancelled.' },
}

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** "09:00:00" → "09:00" */
export const hhmm = (value: string) => value.slice(0, 5)

/** Group a doctor's slots by weekday, Monday first, skipping empty days. */
export function scheduleByDay(slots: AvailabilitySlot[]) {
  return WEEKDAYS.map((name, day) => ({
    day,
    name,
    slots: slots.filter((s) => s.day_of_week === day).sort((a, b) => a.start_time.localeCompare(b.start_time)),
  })).filter((d) => d.slots.length > 0)
}

/** JS Date weekday (0 = Sunday) → API weekday (0 = Monday). */
export const apiWeekday = (date: Date) => (date.getDay() + 6) % 7

/** Client-side hint only; the server makes the real check. */
export function fitsSchedule(slots: AvailabilitySlot[], when: Date) {
  const day = apiWeekday(when)
  const time = `${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`
  return slots.some((s) => s.day_of_week === day && hhmm(s.start_time) <= time && time < hhmm(s.end_time))
}

/** Find the first problem in a schedule, mirroring the server's checks. */
export function scheduleProblem(rows: Pick<AvailabilitySlot, 'day_of_week' | 'start_time' | 'end_time'>[]): string | null {
  for (const row of rows) {
    if (!row.start_time || !row.end_time) return `${WEEKDAYS[row.day_of_week]}: fill in both times.`
    if (row.end_time <= row.start_time) return `${WEEKDAYS[row.day_of_week]}: a slot must end after it starts.`
  }
  for (let day = 0; day < 7; day++) {
    const sorted = rows.filter((r) => r.day_of_week === day).sort((a, b) => a.start_time.localeCompare(b.start_time))
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].start_time < sorted[i - 1].end_time) return `${WEEKDAYS[day]} has overlapping time slots.`
    }
  }
  return null
}

