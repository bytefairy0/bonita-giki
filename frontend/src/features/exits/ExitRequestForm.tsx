import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, LoaderCircle, Send } from 'lucide-react'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toLocalInputValue } from '@/lib/format'
import { ApiError } from '@/services/apiClient'
import type { ExitRequest, NewExitRequest } from '@/types/exits'
import { exitRequestSchema, type ExitRequestFormValues as FormValues } from './exitRequestSchema'
import { useSubmitExitRequest } from './queries'


const fieldMap: Record<string, keyof FormValues> = {
  destination: 'destination',
  reason: 'reason',
  departure_time: 'departure',
  expected_return_time: 'back',
}

export function ExitRequestForm({ onSubmitted }: { onSubmitted: (request: ExitRequest) => void }) {
  const submit = useSubmitExitRequest()
  const [earliest] = useState(() => toLocalInputValue(new Date()))
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(exitRequestSchema),
    defaultValues: { destination: '', reason: '', departure: '', back: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    const body: NewExitRequest = {
      destination: values.destination.trim(),
      reason: values.reason.trim(),
      departure_time: new Date(values.departure).toISOString(),
      expected_return_time: new Date(values.back).toISOString(),
    }
    try {
      onSubmitted(await submit.mutateAsync(body))
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        for (const [field, messages] of Object.entries(error.fields)) {
          const name = fieldMap[field]
          if (name) setError(name, { message: messages[0] })
        }
      }
    }
  })

  const serverError = submit.error instanceof ApiError && !submit.error.fields ? submit.error.message : null

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FormField label="Destination" error={errors.destination?.message} hint="For example: Topi bazaar, Islamabad.">
        <Input autoComplete="off" {...register('destination')} />
      </FormField>

      <div className="grid gap-6 sm:grid-cols-2">
        <FormField label="Leaving at" error={errors.departure?.message}>
          <Input type="datetime-local" min={earliest} {...register('departure')} />
        </FormField>
        <FormField label="Back by" error={errors.back?.message}>
          <Input type="datetime-local" min={earliest} {...register('back')} />
        </FormField>
      </div>

      <FormField
        label="Reason"
        error={errors.reason?.message}
        hint="Seen only by you and your warden: never by gate staff or your guardian."
      >
        <Textarea rows={3} {...register('reason')} />
      </FormField>

      <p className="rounded-2xl bg-brand-sand/70 p-4 text-sm leading-relaxed text-brand-brown-dark">
        Overnight trips, trips that end after curfew and long trips also need your guardian to confirm by email
        (simulated in this prototype) before the warden decides.
      </p>

      {serverError && (
        <p role="alert" className="flex items-center gap-2 rounded-2xl bg-destructive/10 p-4 font-medium text-destructive">
          <CircleAlert className="size-5 shrink-0" aria-hidden="true" />
          {serverError}
        </p>
      )}

      <div>
        <Button type="submit" size="lg" disabled={submit.isPending}>
          {submit.isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
          {submit.isPending ? 'Sending…' : 'Send request'}
        </Button>
      </div>
    </form>
  )
}
