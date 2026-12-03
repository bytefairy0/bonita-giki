import { z } from 'zod'

const MAX_TRIP_DAYS = 7

/** Client-side checks mirror the server's so mistakes show instantly; the server still decides. */
export const exitRequestSchema = z
  .object({
    destination: z.string().trim().min(1, 'Where are you going?').max(100, 'Keep it under 100 characters.'),
    reason: z.string().trim().min(3, 'Please give a short reason.').max(255, 'Keep it under 255 characters.'),
    departure: z.string().min(1, 'Choose when you’ll leave.'),
    back: z.string().min(1, 'Choose when you’ll be back.'),
  })
  .superRefine((values, ctx) => {
    const leave = new Date(values.departure)
    const back = new Date(values.back)
    if (values.departure && leave.getTime() < Date.now() - 5 * 60_000) {
      ctx.addIssue({ code: 'custom', path: ['departure'], message: 'Departure can’t be in the past.' })
    }
    if (values.departure && values.back && back <= leave) {
      ctx.addIssue({ code: 'custom', path: ['back'], message: 'Return must be after departure.' })
    } else if (back.getTime() - leave.getTime() > MAX_TRIP_DAYS * 86_400_000) {
      ctx.addIssue({ code: 'custom', path: ['back'], message: `A trip can last at most ${MAX_TRIP_DAYS} days.` })
    }
  })

export type ExitRequestFormValues = z.infer<typeof exitRequestSchema>
