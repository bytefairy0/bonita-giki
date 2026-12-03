import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, Info, LoaderCircle, MoonStar, Send } from 'lucide-react'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toLocalInputValue } from '@/lib/format'
import { ApiError } from '@/services/apiClient'
import type { Appointment, Doctor } from '@/types/healthcare'
import { appointmentSchema, type AppointmentFormValues } from './appointmentSchema'
import { useRequestAppointment } from './queries'
import { fitsSchedule } from './status'

const fieldMap: Record<string, keyof AppointmentFormValues> = {
  doctor_id: 'doctorId',
  preferred_time: 'when',
  reason: 'reason',
}

/** Rough campus-side hint; the server decides using the student's hostel curfew. */
function looksAfterCurfew(value: string, curfew: string) {
  if (!value) return false
  const time = value.slice(11, 16)
  return time >= curfew.slice(0, 5) || time < '06:00'
}

export function AppointmentForm({
  doctors,
  initialDoctorId,
  curfewTime,
  onSubmitted,
}: {
  doctors: Doctor[]
  initialDoctorId?: number
  curfewTime: string
  onSubmitted: (appointment: Appointment) => void
}) {
  const request = useRequestAppointment()
  const [earliest] = useState(() => toLocalInputValue(new Date()))
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<AppointmentFormValues>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      doctorId: initialDoctorId && doctors.some((d) => d.id === initialDoctorId) ? String(initialDoctorId) : '',
      when: '',
      reason: '',
    },
  })
  const [doctorId, when] = useWatch({ control, name: ['doctorId', 'when'] })
  const doctor = doctors.find((d) => String(d.id) === doctorId)
  const outsideSchedule = doctor && when && !doctor.is_available_now && !fitsSchedule(doctor.availability_slots, new Date(when))
  const afterCurfew = looksAfterCurfew(when, curfewTime)

  const onSubmit = handleSubmit(async (values) => {
    try {
      onSubmitted(
        await request.mutateAsync({
          doctor_id: Number(values.doctorId),
          preferred_time: new Date(values.when).toISOString(),
          reason: values.reason.trim(),
        }),
      )
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        for (const [field, messages] of Object.entries(error.fields)) {
          const name = fieldMap[field]
          if (name) setError(name, { message: messages[0] })
        }
      }
    }
  })

  const serverError = request.error instanceof ApiError && !request.error.fields ? request.error.message : null

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FormField label="Doctor" error={errors.doctorId?.message}>
        <select
          {...register('doctorId')}
          className="h-11 w-full rounded-2xl border border-input bg-brand-surface px-4 text-base outline-none hover:border-brand-brown-muted focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/20 aria-invalid:border-destructive"
        >
          <option value="">Choose a doctor…</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}: {d.specialty}
              {d.is_available_now ? ' (available now)' : ''}
            </option>
          ))}
        </select>
      </FormField>

      <FormField label="Preferred time" error={errors.when?.message}>
        <Input type="datetime-local" min={earliest} {...register('when')} />
      </FormField>

      {outsideSchedule && (
        <p className="flex gap-2 rounded-2xl bg-brand-yellow/25 p-4 text-sm font-medium text-brand-brown-dark">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          This time looks outside {doctor.name}’s schedule, so the request may be refused. Check their hours in the
          directory.
        </p>
      )}
      {afterCurfew && (
        <p className="flex gap-2 rounded-2xl bg-brand-sand/80 p-4 text-sm text-brand-brown-dark">
          <MoonStar className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          This looks like an after-curfew visit. Your hostel’s on-duty warden will be told you need to visit the MC,
          but never the reason.
        </p>
      )}

      <FormField label="Reason" error={errors.reason?.message} hint="Only you and this doctor can read this.">
        <Textarea rows={4} maxLength={500} {...register('reason')} />
      </FormField>

      {serverError && (
        <p role="alert" className="flex items-center gap-2 rounded-2xl bg-destructive/10 p-4 font-medium text-destructive">
          <CircleAlert className="size-5 shrink-0" aria-hidden="true" />
          {serverError}
        </p>
      )}

      <div>
        <Button type="submit" size="lg" disabled={request.isPending}>
          {request.isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
          {request.isPending ? 'Sending…' : 'Send request'}
        </Button>
      </div>
    </form>
  )
}
