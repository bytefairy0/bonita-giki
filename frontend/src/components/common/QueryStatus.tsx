import { Link } from 'react-router'
import { CloudOff, LoaderCircle, SearchX } from 'lucide-react'
import { EmptyState } from './EmptyState'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function LoadingBlock({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn('flex items-center gap-3 rounded-3xl bg-brand-surface/70 p-6 text-brand-brown', className)}>
      <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
      <span className="font-medium">{label}</span>
    </div>
  )
}

export function ErrorBlock({
  error,
  onRetry,
  className,
}: {
  error: Error | null
  onRetry?: () => void
  className?: string
}) {
  return (
    <div role="alert" className={cn('flex flex-col items-start gap-3 rounded-3xl border border-destructive/25 bg-destructive/5 p-6', className)}>
      <span className="flex items-center gap-2 font-semibold text-destructive">
        <CloudOff className="size-5" aria-hidden="true" />
        Couldn’t load this
      </span>
      <p className="text-sm text-muted-foreground">{error?.message ?? 'Something went wrong.'}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

/** For a record that doesn't exist or isn't yours (the API answers 404 either way). */
export function NotFoundBlock({ backTo, backLabel }: { backTo: string; backLabel: string }) {
  return (
    <EmptyState
      icon={SearchX}
      title="We couldn’t find that"
      action={
        <Button asChild variant="outline" size="sm">
          <Link to={backTo}>{backLabel}</Link>
        </Button>
      }
    >
      It may have been removed, or the link is wrong.
    </EmptyState>
  )
}
