import { Link } from 'react-router'
import { ArrowRight, LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

/** A live count that links to the list behind it. */
export function StatTile({
  label,
  value,
  to,
  loading,
  failed = false,
  accent = false,
}: {
  label: string
  value: number | undefined
  to: string
  loading: boolean
  /** The count couldn't be loaded; say so instead of showing a misleading number. */
  failed?: boolean
  accent?: boolean
}) {
  return (
    <Link
      to={to}
      className={cn(
        'group flex flex-col gap-3 rounded-3xl p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        accent ? 'bg-brand-yellow text-brand-brown-dark' : 'bg-brand-surface',
      )}
    >
      <span className="text-sm font-semibold">{label}</span>
      <span className="font-heading text-5xl leading-none font-semibold">
        {loading ? <LoaderCircle className="size-8 animate-spin" aria-label="Loading" /> : failed ? '–' : (value ?? '–')}
      </span>
      {failed && <span className="text-sm font-medium text-destructive">Couldn’t load</span>}
      <span className="inline-flex items-center gap-1 text-sm font-semibold">
        View <ArrowRight className="size-4 transition group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
      </span>
    </Link>
  )
}
