import { useState } from 'react'
import { CalendarClock, Check, CircleAlert, Hospital, LoaderCircle } from 'lucide-react'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/services/apiClient'
import type { Appointment, AppointmentDecision } from '@/types/healthcare'
import { useDecideAppointment } from './queries'

/** The doctor's reply: accept, defer (ask for another time), or redirect to an in-person MC visit. */
export function AppointmentDecisionPanel({ appointment }: { appointment: Appointment }) {
  const decide = useDecideAppointment()
  const [response, setResponse] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  const submit = async (decision: AppointmentDecision) => {
    setLocalError(null)
    const text = response.trim()
    if (decision !== 'ACCEPT' && text.length < 3) {
      setLocalError('Tell the student what to do next.')
      return
    }
    try {
      await decide.mutateAsync({ id: appointment.id, decision, response: text })
    } catch {
      // shown below
    }
  }

  const serverError =
    decide.error instanceof ApiError ? (decide.error.fields?.response?.[0] ?? decide.error.message) : decide.error?.message
  const error = localError ?? serverError
  const busy = (d: AppointmentDecision) => decide.isPending && decide.variables?.decision === d

  return (
    <section aria-labelledby="reply-title" className="flex flex-col gap-5 rounded-[2rem] bg-brand-surface p-6 shadow-soft ring-2 ring-brand-yellow/60 sm:p-8">
      <h2 id="reply-title" className="text-2xl font-semibold">
        Your reply
      </h2>
      <FormField label="Message to the student" hint="Required to defer or redirect. Only the student sees it.">
        <Textarea rows={3} maxLength={500} value={response} onChange={(e) => setResponse(e.target.value)} />
      </FormField>
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-2xl bg-destructive/10 p-3 text-sm font-medium text-destructive">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => void submit('ACCEPT')} disabled={decide.isPending}>
          {busy('ACCEPT') ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
          Accept
        </Button>
        <Button variant="outline" onClick={() => void submit('DEFER')} disabled={decide.isPending}>
          {busy('DEFER') ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <CalendarClock aria-hidden="true" />}
          Defer
        </Button>
        <Button variant="outline" onClick={() => void submit('REDIRECT')} disabled={decide.isPending}>
          {busy('REDIRECT') ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Hospital aria-hidden="true" />}
          Visit in person
        </Button>
      </div>
    </section>
  )
}
