import { useId, useState } from 'react'
import { Check, CircleAlert, LoaderCircle, ShieldAlert, X } from 'lucide-react'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/services/apiClient'
import type { ExitRequest } from '@/types/exits'
import { useDecideExitRequest } from './queries'

/** Approve or reject a pending request. The server re-checks every rule. */
export function DecisionPanel({ request }: { request: ExitRequest }) {
  const decide = useDecideExitRequest()
  const [remarks, setRemarks] = useState('')
  const [override, setOverride] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const overrideId = useId()

  const guardianStatus = request.guardian_confirmation?.status
  const needsOverride = request.requires_guardian_confirmation && guardianStatus !== 'CONFIRMED'
  const guardianText =
    guardianStatus === 'DECLINED'
      ? 'The guardian declined this trip.'
      : guardianStatus === 'PENDING'
        ? 'The guardian hasn’t answered yet.'
        : guardianStatus === 'EXPIRED'
          ? 'The guardian’s link expired without an answer.'
          : 'No guardian is on file for this student.'

  const submit = async (decision: 'APPROVE' | 'REJECT') => {
    setLocalError(null)
    const trimmed = remarks.trim()
    if ((decision === 'REJECT' || (needsOverride && override)) && trimmed.length < 3) {
      setLocalError(decision === 'REJECT' ? 'Add a short remark so the student knows why.' : 'Explain how you confirmed with the family.')
      return
    }
    try {
      await decide.mutateAsync({
        id: request.id,
        decision,
        remarks: trimmed,
        override_guardian: decision === 'APPROVE' && needsOverride && override,
      })
    } catch {
      // shown below from decide.error
    }
  }

  const serverError =
    decide.error instanceof ApiError
      ? (decide.error.fields?.remarks?.[0] ?? decide.error.message)
      : decide.error?.message
  const error = localError ?? serverError

  return (
    <section aria-labelledby="decision-title" className="flex flex-col gap-5 rounded-[2rem] bg-brand-surface p-6 shadow-soft ring-2 ring-brand-yellow/60 sm:p-8">
      <h2 id="decision-title" className="text-2xl font-semibold">
        Your decision
      </h2>

      {needsOverride && (
        <div className="flex flex-col gap-3 rounded-2xl bg-brand-yellow/25 p-4">
          <p className="flex gap-2 font-medium text-brand-brown-dark">
            <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <span>
              {guardianText} Approving anyway is an override and is recorded in the audit log.
            </span>
          </p>
          <div className="flex items-start gap-3">
            <input
              id={overrideId}
              type="checkbox"
              checked={override}
              onChange={(event) => setOverride(event.target.checked)}
              className="mt-1 size-4 accent-[var(--brand-brown)]"
            />
            <label htmlFor={overrideId} className="text-sm font-medium">
              I have confirmed this trip with the family another way
            </label>
          </div>
        </div>
      )}

      <FormField
        label="Remarks"
        hint={needsOverride ? 'Required to reject or to override. The student will see this.' : 'Required to reject. The student will see this.'}
      >
        <Textarea rows={3} maxLength={255} value={remarks} onChange={(event) => setRemarks(event.target.value)} />
      </FormField>

      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-2xl bg-destructive/10 p-3 text-sm font-medium text-destructive">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <Button onClick={() => void submit('APPROVE')} disabled={decide.isPending || (needsOverride && !override)}>
          {decide.isPending && decide.variables?.decision === 'APPROVE' ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <Check aria-hidden="true" />
          )}
          Approve
        </Button>
        <Button variant="outline" onClick={() => void submit('REJECT')} disabled={decide.isPending}>
          {decide.isPending && decide.variables?.decision === 'REJECT' ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <X aria-hidden="true" />
          )}
          Reject
        </Button>
      </div>
    </section>
  )
}
