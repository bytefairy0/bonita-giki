import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CircleAlert, CircleCheck, CircleX, LoaderCircle, MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/format'
import { answerGuardianLink, getGuardianLink } from '@/services/exitService'
import { ApiError } from '@/services/apiClient'

/**
 * Public page opened from the (simulated) email link. Guardians don't have
 * accounts: the single-use link token is their only credential.
 */
export default function GuardianConfirmPage() {
  const token = useParams().token ?? ''
  const link = useQuery({ queryKey: ['guardian-link', token], queryFn: () => getGuardianLink(token), enabled: !!token })
  const answer = useMutation({ mutationFn: (decision: 'CONFIRM' | 'DECLINE') => answerGuardianLink(token, decision) })

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-5 py-16 sm:py-24">
      <p className="text-xs font-bold tracking-[0.2em] text-brand-brown uppercase">Guardian confirmation</p>
      {link.isPending ? (
        <p role="status" className="flex items-center gap-2 text-brand-brown">
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> Loading…
        </p>
      ) : link.isError ? (
        <Message icon={CircleAlert} title="This link isn’t valid">
          {link.error instanceof ApiError && link.error.status === 404
            ? 'Please check that you opened the full link from the email.'
            : link.error.message}
        </Message>
      ) : answer.isSuccess ? (
        <Message icon={answer.variables === 'CONFIRM' ? CircleCheck : CircleX} title="Thank you, your answer is saved">
          {answer.variables === 'CONFIRM'
            ? `You confirmed ${link.data.student_first_name}’s trip. The hostel warden makes the final decision.`
            : `You declined ${link.data.student_first_name}’s trip. The hostel warden has been told.`}
        </Message>
      ) : (
        <>
          <h1 className="text-4xl font-semibold sm:text-5xl">
            Is {link.data.student_first_name}’s trip okay with you?
          </h1>
          <dl className="grid gap-4 rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:grid-cols-2 sm:p-8">
            <div className="sm:col-span-2">
              <dt className="text-sm text-muted-foreground">Going to</dt>
              <dd className="text-xl font-semibold">{link.data.destination}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Leaving</dt>
              <dd className="font-semibold">{formatDateTime(link.data.departure_time)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Back by</dt>
              <dd className="font-semibold">{formatDateTime(link.data.expected_return_time)}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm text-muted-foreground">Hostel</dt>
              <dd className="font-semibold">{link.data.hostel}</dd>
            </div>
          </dl>

          {link.data.can_respond ? (
            <>
              {answer.isError && (
                <p role="alert" className="flex items-center gap-2 rounded-2xl bg-destructive/10 p-4 font-medium text-destructive">
                  <CircleAlert className="size-5 shrink-0" aria-hidden="true" />
                  {answer.error.message}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <Button size="lg" disabled={answer.isPending} onClick={() => answer.mutate('CONFIRM')}>
                  {answer.isPending && answer.variables === 'CONFIRM' && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                  Yes, I confirm
                </Button>
                <Button size="lg" variant="outline" disabled={answer.isPending} onClick={() => answer.mutate('DECLINE')}>
                  {answer.isPending && answer.variables === 'DECLINE' && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                  No, I don’t agree
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                This link works once and expires {formatDateTime(link.data.expires_at)}. The hostel warden makes the final
                decision.
              </p>
            </>
          ) : (
            <Message icon={MailCheck} title="No answer needed now" level={2}>
              {link.data.status === 'CONFIRMED' || link.data.status === 'DECLINED'
                ? 'This link has already been answered.'
                : 'This link has expired or the request was closed. Please contact the hostel warden if needed.'}
            </Message>
          )}
        </>
      )}
    </div>
  )
}

function Message({
  icon: Icon,
  title,
  children,
  level = 1,
}: {
  icon: typeof CircleCheck
  title: string
  children: ReactNode
  level?: 1 | 2
}) {
  const Heading = level === 1 ? 'h1' : 'h2'
  return (
    <div role="status" className="flex flex-col items-start gap-3 rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
      <Icon className="size-8 text-brand-brown" aria-hidden="true" />
      <Heading className="text-3xl font-semibold">{title}</Heading>
      <p className="text-muted-foreground">{children}</p>
    </div>
  )
}
