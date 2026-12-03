import { z } from 'zod'

export const appointmentSchema = z
  .object({
    doctorId: z.string().min(1, 'Choose a doctor.'),
    when: z.string().min(1, 'Choose a time.'),
    reason: z.string().trim().min(5, 'Describe the reason in a few words.').max(500, 'Keep it under 500 characters.'),
  })
  .superRefine((values, ctx) => {
    const when = new Date(values.when)
    if (values.when && when.getTime() < Date.now()) {
      ctx.addIssue({ code: 'custom', path: ['when'], message: 'Pick a time in the future.' })
    } else if (when.getTime() > Date.now() + 14 * 86_400_000) {
      ctx.addIssue({ code: 'custom', path: ['when'], message: 'Requests can be made at most 14 days ahead.' })
    }
  })

export type AppointmentFormValues = z.infer<typeof appointmentSchema>
