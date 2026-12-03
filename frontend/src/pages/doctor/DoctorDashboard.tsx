import { StatTile } from '@/components/common/StatTile'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { useAuth } from '@/hooks/useAuth'
import { AvailableNowToggle } from '@/features/healthcare/AvailableNowToggle'
import { useAppointments, useMyDoctorProfile } from '@/features/healthcare/queries'
import type { DoctorProfile } from '@/types/auth'
import { DashboardHome, SummaryList } from '../DashboardHome'

function DoctorOverview() {
  const me = useMyDoctorProfile()
  const waiting = useAppointments({ status: ['REQUESTED'] })
  const tonight = useAppointments({ status: ['REQUESTED'], afterCurfew: true })
  const accepted = useAppointments({ status: ['ACCEPTED'] })

  return (
    <>
      <section aria-labelledby="request-counts" className="flex flex-col gap-4">
        <h2 id="request-counts" className="text-2xl font-semibold">
          Appointment requests
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile label="Waiting for your reply" value={waiting.data?.count} loading={waiting.isPending} failed={waiting.isError} to="/doctor/requests" accent />
          <StatTile label="After curfew, waiting" value={tonight.data?.count} loading={tonight.isPending} failed={tonight.isError} to="/doctor/requests?view=curfew" />
          <StatTile label="Accepted" value={accepted.data?.count} loading={accepted.isPending} failed={accepted.isError} to="/doctor/requests?view=accepted" />
        </div>
      </section>
      <section aria-labelledby="availability" className="flex flex-col gap-4 rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
        <h2 id="availability" className="text-2xl font-semibold">
          Your availability
        </h2>
        {me.isPending ? (
          <LoadingBlock label="Loading…" />
        ) : me.isError ? (
          <ErrorBlock error={me.error} onRetry={() => void me.refetch()} />
        ) : (
          <AvailableNowToggle doctor={me.data} />
        )}
      </section>
    </>
  )
}

export default function DoctorDashboard() {
  const { user } = useAuth()
  const profile = user?.profile as DoctorProfile | null

  return (
    <DashboardHome
      summary={
        profile ? (
          <SummaryList items={[['Specialty', profile.specialty]]} />
        ) : (
          <p className="text-muted-foreground">Your doctor profile hasn’t been set up yet.</p>
        )
      }
      upcoming={[]}
    >
      {profile && <DoctorOverview />}
    </DashboardHome>
  )
}
