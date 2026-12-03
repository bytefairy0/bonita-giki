import { Link } from 'react-router'
import { ScanLine } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { StatTile } from '@/components/common/StatTile'
import { Button } from '@/components/ui/button'
import { useRecentMovements } from '@/features/gate/queries'
import type { GateSecurityProfile } from '@/types/auth'
import { DashboardHome, SummaryList } from '../DashboardHome'

export default function SecurityDashboard() {
  const { user } = useAuth()
  const profile = user?.profile as GateSecurityProfile | null
  const movements = useRecentMovements()

  return (
    <DashboardHome summary={<SummaryList items={[['Gate', profile?.gate_name ?? 'Not assigned']]} />} upcoming={[]}>
      <section aria-labelledby="gate-actions" className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[2rem] bg-brand-brown-dark p-6 text-white shadow-lift sm:p-8">
          <div>
            <h2 id="gate-actions" className="text-3xl font-semibold text-white">
              Student at the gate?
            </h2>
            <p className="mt-2 text-white/80">Scan their QR pass or type the code to get a clear allow or deny.</p>
          </div>
          <Button asChild size="lg" variant="accent">
            <Link to="/security/verify">
              <ScanLine aria-hidden="true" />
              Verify a pass
            </Link>
          </Button>
        </div>
        <StatTile label="Movements in the last 24 h" value={movements.data?.count} loading={movements.isPending} failed={movements.isError} to="/security/log" />
      </section>
    </DashboardHome>
  )
}
