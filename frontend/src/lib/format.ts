/**
 * Date formatting for the UI. Times are shown in the browser's time zone, which
 * on campus is Asia/Karachi (the same zone the server uses for curfew rules).
 */
const dateTime = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})
const timeOnly = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const dayOnly = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))
export const formatTime = (iso: string) => timeOnly.format(new Date(iso))

function sameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString()
}

/** "Tue 3 Dec, 10:00 → 14:00" or "Tue 3 Dec, 18:00 → Wed 4 Dec, 12:00". */
export function formatTrip(departure: string, back: string) {
  const start = new Date(departure)
  const end = new Date(back)
  const to = sameDay(start, end) ? timeOnly.format(end) : dateTime.format(end)
  return `${dateTime.format(start)} → ${to}`
}

export const formatDay = (iso: string) => dayOnly.format(new Date(iso))

/** Value for <input type="datetime-local"> in the browser's local time. */
export function toLocalInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
