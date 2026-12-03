import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { useAuth } from '@/hooks/useAuth'
import { roleMeta } from '@/lib/roles'

export interface UpcomingSection {
  icon: LucideIcon
  title: string
  description: string
}

function greeting(now = new Date()): string {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

/**
 * Shared skeleton for the Phase 4 role dashboards: greeting, a summary of the
 * signed-in account, and honest empty states for features that arrive later.
 * No made-up numbers or records are shown.
 */
export function DashboardHome({
  summary,
  upcoming,
  children,
}: {
  summary: ReactNode
  upcoming: UpcomingSection[]
  children?: ReactNode
}) {
  const { user } = useAuth()
  if (!user) return null

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        eyebrow={`${roleMeta[user.role].label} dashboard`}
        title={`${greeting()}, ${user.first_name || user.full_name}`}
        description="Here’s your space in Bonita GIKI."
      />

      <section aria-labelledby="account-summary" className="rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
        <h2 id="account-summary" className="font-sans text-sm font-bold tracking-wide text-brand-brown uppercase">
          Your account
        </h2>
        <div className="mt-4">{summary}</div>
      </section>

      {children}

      {upcoming.length > 0 && (
      <section aria-labelledby="coming-up" className="flex flex-col gap-4">
        <div>
          <h2 id="coming-up" className="text-2xl font-semibold">
            Coming to this dashboard
          </h2>
          <p className="mt-1 text-muted-foreground">These sections are being built and will appear here.</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {upcoming.map((section) => (
            <li key={section.title}>
              <EmptyState icon={section.icon} title={section.title} className="h-full">
                {section.description}
              </EmptyState>
            </li>
          ))}
        </ul>
      </section>
      )}
    </div>
  )
}

/** Definition list used for account summaries. */
export function SummaryList({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
