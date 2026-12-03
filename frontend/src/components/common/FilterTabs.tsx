import { cn } from '@/lib/utils'

/**
 * A segmented control for list filters. Built from toggle buttons (aria-pressed)
 * rather than tabs: the list below is one region, not separate tab panels.
 */
export function FilterTabs<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex w-fit flex-wrap gap-1 rounded-full bg-brand-sand p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-full px-4 py-1.5 text-sm font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:outline-none',
            o.value === value ? 'bg-brand-surface text-brand-brown-dark shadow-soft' : 'text-brand-brown hover:bg-brand-surface/60',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
