import { Link, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { EmergencyNotice } from '@/components/common/EmergencyNotice'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { AppointmentForm } from '@/features/healthcare/AppointmentForm'
import { useDoctors } from '@/features/healthcare/queries'
import { useAuth } from '@/hooks/useAuth'
import type { StudentProfile } from '@/types/auth'

export default function NewAppointmentPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const doctors = useDoctors()
  const curfew = (user?.profile as StudentProfile | null)?.hostel.curfew_time ?? '22:00:00'

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <Link to="/student/appointments" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-brand-brown hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All appointments
      </Link>
      <PageHeader eyebrow="Healthcare" title="Request an appointment" description="The doctor will accept, suggest another time, or ask you to come in person." />
      <EmergencyNotice className="mt-0" headingLevel={2} />
      <section className="rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
        {doctors.isPending ? (
          <LoadingBlock label="Loading doctors…" />
        ) : doctors.isError ? (
          <ErrorBlock error={doctors.error} onRetry={() => void doctors.refetch()} />
        ) : (
          <AppointmentForm
            doctors={doctors.data}
            initialDoctorId={Number(params.get('doctor')) || undefined}
            curfewTime={curfew}
            onSubmitted={(a) => navigate(`/student/appointments/${a.id}`, { state: { justSent: true } })}
          />
        )}
      </section>
    </div>
  )
}
