import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Doctor } from '@/types/healthcare'
import { useSetAvailableNow } from './queries'

/** The doctor's live "available now" switch, shown to students in the directory. */
export function AvailableNowToggle({ doctor }: { doctor: Doctor }) {
  const toggle = useSetAvailableNow()
  const on = toggle.isSuccess ? toggle.data.is_available_now : doctor.is_available_now
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">
        Students currently see you as <strong className="text-foreground">{on ? 'available now' : 'not available right now'}</strong>.
        {on ? ' You can receive requests for the next 3 hours, even outside your schedule.' : ''}
      </p>
      <Button
        role="switch"
        aria-checked={on}
        variant={on ? 'accent' : 'outline'}
        disabled={toggle.isPending}
        onClick={() => toggle.mutate(!on)}
      >
        {toggle.isPending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
        Available now: {on ? 'On' : 'Off'}
      </Button>
      {toggle.isError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {toggle.error.message}
        </p>
      )}
    </div>
  )
}
