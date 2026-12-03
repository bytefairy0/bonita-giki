import { useAuth } from '@/hooks/useAuth'
import { StatTile } from '@/components/common/StatTile'
import { useExitRequests } from '@/features/exits/queries'
import { useCurfewAlerts } from '@/features/healthcare/queries'
import type { WardenProfile } from '@/types/auth'
import { DashboardHome, SummaryList } from '../DashboardHome'

function ExitCounts() {
  const pending = useExitRequests({ status: ['PENDING_WARDEN'] })
  const guardian = useExitRequests({ status: ['PENDING_GUARDIAN'] })
  const out = useExitRequests({ out: true })
  const alerts = useCurfewAlerts(true)

  return (
    <section aria-labelledby="exit-counts" className="flex flex-col gap-4">
      <h2 id="exit-counts" className="text-2xl font-semibold">
        Today at a glance
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Need your decision" value={pending.data?.count} loading={pending.isPending} failed={pending.isError} to="/warden/requests?view=pending" accent />
        <StatTile label="Waiting for a guardian" value={guardian.data?.count} loading={guardian.isPending} failed={guardian.isError} to="/warden/requests?view=guardian" />
        <StatTile label="Out on a pass now" value={out.data?.count} loading={out.isPending} failed={out.isError} to="/warden/requests?view=out" />
        <StatTile label="After-curfew MC visits (unseen)" value={alerts.data?.count} loading={alerts.isPending} failed={alerts.isError} to="/warden/alerts" />
      </div>
    </section>
  )
}

export default function WardenDashboard() {
  const { user } = useAuth()
  const profile = user?.profile as WardenProfile | null

  return (
    <DashboardHome
      summary={
        profile ? (
          <SummaryList
            items={[
              ['Hostel', profile.hostel.name],
              ['Curfew', profile.hostel.curfew_time.slice(0, 5)],
              ['After-curfew alerts', profile.is_on_duty ? 'On duty: you receive them' : 'Off duty'],
            ]}
          />
        ) : (
          <p className="text-muted-foreground">Your warden profile hasn’t been set up yet.</p>
        )
      }
      upcoming={[]}
    >
      {profile && <ExitCounts />}
    </DashboardHome>
  )
}
