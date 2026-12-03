import { useRef, useState } from 'react'
import { CircleAlert, CircleCheck, KeyRound, LoaderCircle } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PassCheckResult } from '@/features/gate/PassCheckResult'
import { QrScanner } from '@/features/gate/QrScanner'
import { useRecordMovement, useVerifyPass } from '@/features/gate/queries'
import { formatTime } from '@/lib/format'
import type { Movement } from '@/types/exits'

/**
 * Gate workflow: scan (or type) → see the server's verdict → record the
 * movement. Verifying never records anything; only the button does.
 */
export default function VerifyPassPage() {
  const verify = useVerifyPass()
  const record = useRecordMovement()
  const [code, setCode] = useState('')
  const [method, setMethod] = useState<'SCAN' | 'MANUAL'>('SCAN')
  const [recorded, setRecorded] = useState<Movement | null>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  const check = (value: string, how: 'SCAN' | 'MANUAL') => {
    if (!value.trim()) return
    setMethod(how)
    setRecorded(null)
    record.reset()
    verify.mutate(value, { onSettled: () => resultRef.current?.focus() })
  }

  const onRecord = () => {
    const result = verify.data
    if (!result?.allowed_action) return
    record.mutate(
      { shortCode: result.short_code, direction: result.allowed_action, method },
      {
        onSuccess: (movement) => {
          setRecorded(movement)
          setCode('')
          verify.reset()
          resultRef.current?.focus()
        },
      },
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Gate security"
        title="Verify a gate pass"
        description="Scan the student’s QR code, or type the short code printed under it."
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,24rem)_1fr]">
        <div className="flex flex-col gap-8">
          <QrScanner onScan={(text) => check(text, 'SCAN')} />

          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              check(code, 'MANUAL')
            }}
          >
            <label htmlFor="manual-code" className="font-semibold">
              Or type the code
            </label>
            <div className="flex gap-2">
              <Input
                id="manual-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="ABC-123"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="font-mono text-lg tracking-widest uppercase"
              />
              <Button type="submit" disabled={verify.isPending || !code.trim()}>
                {verify.isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <KeyRound aria-hidden="true" />}
                Check
              </Button>
            </div>
          </form>
        </div>

        <div ref={resultRef} tabIndex={-1} className="outline-none" aria-live="polite">
          {recorded ? (
            <div role="status" className="flex items-start gap-4 rounded-[2rem] bg-brand-surface p-6 shadow-soft ring-4 ring-success/60 sm:p-8">
              <CircleCheck className="size-8 shrink-0 text-success" aria-hidden="true" />
              <div>
                <p className="text-2xl font-semibold">
                  {recorded.direction === 'EXIT' ? 'Exit recorded' : 'Return recorded'}
                </p>
                <p className="text-muted-foreground">
                  {recorded.student_name} · {recorded.registration_no} at {formatTime(recorded.recorded_at)}
                  {recorded.is_late ? ' (late return)' : ''}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">Ready for the next student.</p>
              </div>
            </div>
          ) : verify.isError ? (
            <div role="alert" className="flex items-start gap-4 rounded-[2rem] bg-brand-surface p-6 shadow-soft ring-4 ring-destructive/60 sm:p-8">
              <CircleAlert className="size-8 shrink-0 text-destructive" aria-hidden="true" />
              <div>
                <p className="text-2xl font-semibold">Do not allow</p>
                <p className="text-muted-foreground">{verify.error.message}</p>
              </div>
            </div>
          ) : verify.data ? (
            <div className="flex flex-col gap-4">
              {record.isError && (
                <p role="alert" className="flex items-center gap-2 rounded-2xl bg-destructive/10 p-4 font-medium text-destructive">
                  <CircleAlert className="size-5 shrink-0" aria-hidden="true" />
                  {record.error.message}
                </p>
              )}
              <PassCheckResult check={verify.data} onRecord={onRecord} recording={record.isPending} />
            </div>
          ) : (
            <div className="grid h-full min-h-60 place-items-center rounded-[2rem] border-2 border-dashed border-brand-brown-dark/15 p-8 text-center text-muted-foreground">
              The result appears here after a scan.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
