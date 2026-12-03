import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Placeholder for a list or panel with nothing to show yet. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-3 rounded-3xl border border-dashed border-brand-brown-dark/20 bg-brand-surface/60 p-6',
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-full bg-brand-sand text-brand-brown">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h3 className="font-sans text-base font-bold">{title}</h3>
      {children && <div className="text-sm leading-relaxed text-muted-foreground">{children}</div>}
      {action}
    </div>
  )
}
