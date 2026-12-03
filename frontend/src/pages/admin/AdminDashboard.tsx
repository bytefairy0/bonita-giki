import { Link } from 'react-router'
import { ExternalLink, ShieldCheck, Users } from 'lucide-react'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Button } from '@/components/ui/button'
import { EmergencyNoticeEditor } from '@/features/admin/EmergencyNoticeEditor'
import { useAdminStats, useEmergencyNotice } from '@/features/admin/queries'
import { appointmentStatusMeta } from '@/features/healthcare/status'
import { exitStatusMeta } from '@/features/exits/status'
import { useAuth } from '@/hooks/useAuth'
import { formatTime } from '@/lib/format'
import { roleMeta } from '@/lib/roles'
import type { Role } from '@/types/auth'
import type { AppointmentStatus } from '@/types/healthcare'
import type { ExitStatus } from '@/types/exits'
import { DashboardHome, SummaryList } from '../DashboardHome'

function Breakdown({ title, rows }: { title: string; rows: [label: string, value: number][] }) {
  const total = rows.reduce((sum, [, n]) => sum + n, 0)
  return (
    <div className="rounded-3xl bg-brand-surface p-6 shadow-soft">
      <h3 className="font-sans text-sm font-bold tracking-wide text-brand-brown uppercase">{title}</h3>
      <p className="mt-1 font-heading text-4xl font-semibold">{total}</p>
      <dl className="mt-4 flex flex-col gap-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Statistics() {
  const stats = useAdminStats()
  if (stats.isPending) return <LoadingBlock label="Loading statistics…" />
  if (stats.isError) return <ErrorBlock error={stats.error} onRetry={() => void stats.refetch()} />
  const s = stats.data
  return (
    <section aria-labelledby="stats" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="stats" className="text-2xl font-semibold">
          Activity overview
        </h2>
        <p className="text-sm text-muted-foreground">Counts only, no personal or medical details · as of {formatTime(s.generated_at)}</p>
      </div>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            ['Students out now', s.students_out_now],
            ['Overdue returns', s.students_overdue],
            ['Unseen after-curfew alerts', s.curfew_alerts_open],
            ['Audit events (24 h)', s.audit_events_last_24h],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-3xl bg-brand-surface p-5 shadow-soft">
            <dt className="text-sm font-semibold">{label}</dt>
            <dd className="mt-2 font-heading text-5xl leading-none font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 lg:grid-cols-3">
        <Breakdown
          title="Exit requests"
          rows={Object.entries(s.exit_requests_by_status).map(([k, v]) => [exitStatusMeta[k as ExitStatus]?.label ?? k, v])}
        />
        <Breakdown
          title="Appointments"
          rows={Object.entries(s.appointments_by_status).map(([k, v]) => [appointmentStatusMeta[k as AppointmentStatus]?.label ?? k, v])}
        />
        <Breakdown
          title="Active accounts"
          rows={Object.entries(s.users_by_role).map(([k, v]) => [roleMeta[k as Role]?.label ?? k, v])}
        />
      </div>
    </section>
  )
}

function NoticeSection() {
  const notice = useEmergencyNotice()
  return (
    <section aria-labelledby="notice" className="flex flex-col gap-4 rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
      <h2 id="notice" className="text-2xl font-semibold">
        Emergency notice
      </h2>
      {notice.isPending ? <LoadingBlock label="Loading notice…" /> : <EmergencyNoticeEditor current={notice.data ?? null} />}
    </section>
  )
}

export default function AdminDashboard() {
  const { user } = useAuth()

  return (
    <DashboardHome summary={<SummaryList items={[['Signed in as', user?.email ?? ''], ['Access', 'Demo data management']]} />} upcoming={[]}>
      <Statistics />
      <NoticeSection />
      <section aria-labelledby="admin-tools" className="flex flex-col gap-4">
        <h2 id="admin-tools" className="text-2xl font-semibold">
          Management tools
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col items-start gap-4 rounded-[2rem] bg-brand-surface p-6 shadow-soft">
            <span className="grid size-11 place-items-center rounded-full bg-brand-yellow/50">
              <Users className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold">Users, hostels, schedules and demo data</p>
              <p className="text-sm text-muted-foreground">In the admin site. Appointment reasons are hidden there.</p>
            </div>
            <Button asChild variant="outline">
              <a href="/admin/">
                Open admin site <ExternalLink aria-hidden="true" />
              </a>
            </Button>
          </div>
          <div className="flex flex-col items-start gap-4 rounded-[2rem] bg-brand-surface p-6 shadow-soft">
            <span className="grid size-11 place-items-center rounded-full bg-brand-pink/40">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold">Audit log</p>
              <p className="text-sm text-muted-foreground">Who did what, and when. Your own viewing is logged too.</p>
            </div>
            <Button asChild variant="outline">
              <Link to="/manage/audit">Open audit log</Link>
            </Button>
          </div>
        </div>
      </section>
    </DashboardHome>
  )
}
