import { cn } from '@/lib/utils'

/** Wordmark: a petal mark + "Bonita GIKI". Decorative SVG, text carries the name. */
export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden="true">
        <path
          d="M16 3c4.5 3.2 6.5 7.4 6 12.6C21.5 21 19.2 25 16 29c-3.2-4-5.5-8-6-13.4C9.5 10.4 11.5 6.2 16 3Z"
          className="fill-brand-pink"
        />
        <path
          d="M4 17.5c4-1.8 8-1.4 12 1.2 4-2.6 8-3 12-1.2-2.4 5.6-6.4 8.6-12 9-5.6-.4-9.6-3.4-12-9Z"
          className={inverted ? 'fill-brand-cream' : 'fill-brand-brown-dark'}
        />
        <circle cx="16" cy="11" r="2.4" className="fill-brand-yellow" />
      </svg>
      <span
        className={cn(
          'font-heading text-xl leading-none font-semibold tracking-tight',
          inverted ? 'text-brand-cream' : 'text-brand-brown-dark',
        )}
      >
        Bonita <span className="italic">GIKI</span>
      </span>
    </span>
  )
}
