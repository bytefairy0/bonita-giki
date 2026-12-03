import { useState } from 'react'
import { CircleAlert, CircleCheck, LoaderCircle, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/services/apiClient'
import type { AvailabilitySlot } from '@/types/healthcare'
import { useSaveAvailability } from './queries'
import { hhmm, scheduleProblem, WEEKDAYS } from './status'

interface Row {
  key: number
  day_of_week: number
  start_time: string
  end_time: string
}

let nextKey = 1

/** Weekly duty hours, edited per day and saved in one go. */
export function ScheduleEditor({ initial }: { initial: AvailabilitySlot[] }) {
  const save = useSaveAvailability()
  const [rows, setRows] = useState<Row[]>(() =>
    initial.map((s) => ({ key: nextKey++, day_of_week: s.day_of_week, start_time: hhmm(s.start_time), end_time: hhmm(s.end_time) })),
  )
  const [problem, setProblem] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const update = (key: number, changes: Partial<Row>) => {
    setSaved(false)
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...changes } : r)))
  }
  const add = (day: number) => {
    setSaved(false)
    setRows((current) => [...current, { key: nextKey++, day_of_week: day, start_time: '09:00', end_time: '13:00' }])
  }
  const remove = (key: number) => {
    setSaved(false)
    setRows((current) => current.filter((r) => r.key !== key))
  }

  const onSave = async () => {
    const issue = scheduleProblem(rows)
    setProblem(issue)
    setSaved(false)
    if (issue) return
    try {
      await save.mutateAsync(rows.map(({ day_of_week, start_time, end_time }) => ({ day_of_week, start_time, end_time })))
      setSaved(true)
    } catch {
      // shown below
    }
  }

  const serverError =
    save.error instanceof ApiError ? (Object.values(save.error.fields ?? {})[0]?.[0] ?? save.error.message) : save.error?.message
  const error = problem ?? serverError

  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col gap-3">
        {WEEKDAYS.map((name, day) => {
          const dayRows = rows.filter((r) => r.day_of_week === day)
          return (
            <li key={name} className="flex flex-col gap-3 rounded-3xl bg-brand-surface p-5 shadow-soft sm:flex-row sm:items-start">
              <h3 className="w-28 shrink-0 pt-2 font-sans font-bold">{name}</h3>
              <div className="flex flex-1 flex-col gap-2">
                {dayRows.length === 0 && <p className="pt-2 text-sm text-muted-foreground">Off</p>}
                {dayRows.map((row, index) => (
                  <div key={row.key} className="flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor={`start-${row.key}`}>
                      {name} slot {index + 1} start
                    </label>
                    <Input id={`start-${row.key}`} type="time" value={row.start_time} onChange={(e) => update(row.key, { start_time: e.target.value })} className="w-32" />
                    <span aria-hidden="true">–</span>
                    <label className="sr-only" htmlFor={`end-${row.key}`}>
                      {name} slot {index + 1} end
                    </label>
                    <Input id={`end-${row.key}`} type="time" value={row.end_time} onChange={(e) => update(row.key, { end_time: e.target.value })} className="w-32" />
                    <Button variant="ghost" size="icon-sm" onClick={() => remove(row.key)} aria-label={`Remove ${name} slot ${index + 1}`}>
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button variant="outline" size="sm" onClick={() => add(day)} aria-label={`Add a ${name} slot`}>
                <Plus aria-hidden="true" />
                Add
              </Button>
            </li>
          )
        })}
      </ul>

      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-2xl bg-destructive/10 p-4 font-medium text-destructive">
          <CircleAlert className="size-5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-brand-pink/25 p-4 font-medium text-brand-brown-dark">
          <CircleCheck className="size-5 shrink-0" aria-hidden="true" />
          Schedule saved. Students see it in the directory now.
        </p>
      )}
      <div>
        <Button size="lg" onClick={() => void onSave()} disabled={save.isPending}>
          {save.isPending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
          Save schedule
        </Button>
      </div>
    </div>
  )
}
