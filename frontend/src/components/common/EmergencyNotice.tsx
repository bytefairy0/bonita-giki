import { CircleAlert } from 'lucide-react'
import { FALLBACK_NOTICE } from '@/features/admin/fallbackNotice'
import { useEmergencyNotice } from '@/features/admin/queries'
import { cn } from '@/lib/utils'

/** Scope feature F7: shown on healthcare content, directing to in-person help. Admins can edit the text. */
export function EmergencyNotice({ className, headingLevel = 3 }: { className?: string; headingLevel?: 2 | 3 }) {
  // Pages pick the level that fits their outline (h3 inside a landing section, h2 on a dashboard page).
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const notice = useEmergencyNotice()
  const { title, body } = notice.data ?? FALLBACK_NOTICE
  return (
    <aside
      aria-labelledby="emergency-title"
      className={cn(
        'mt-10 flex flex-col gap-4 rounded-3xl border-2 border-destructive/30 bg-brand-surface p-6 sm:flex-row sm:items-start sm:p-8',
        className,
      )}
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
        <CircleAlert className="size-6" aria-hidden="true" />
      </span>
      <div>
        <Heading id="emergency-title" className="font-sans text-lg font-bold text-destructive">
          {title}
        </Heading>
        <p className="mt-1 leading-relaxed whitespace-pre-line text-foreground/85">{body}</p>
      </div>
    </aside>
  )
}
