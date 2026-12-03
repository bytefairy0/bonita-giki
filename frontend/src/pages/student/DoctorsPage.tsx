import { Link } from 'react-router'
import { CalendarPlus, Stethoscope } from 'lucide-react'
import { EmergencyNotice } from '@/components/common/EmergencyNotice'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { Button } from '@/components/ui/button'
import { DoctorCard } from '@/features/healthcare/DoctorCard'
import { useDoctors } from '@/features/healthcare/queries'

export default function DoctorsPage() {
  const doctors = useDoctors()
  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Healthcare" title="MC doctors" description="Who’s at the Medical Center, and when." />
      <EmergencyNotice className="mt-0" headingLevel={2} />
      {doctors.isPending ? (
        <LoadingBlock label="Loading doctors…" />
      ) : doctors.isError ? (
        <ErrorBlock error={doctors.error} onRetry={() => void doctors.refetch()} />
      ) : doctors.data.length === 0 ? (
        <EmptyState icon={Stethoscope} title="No doctors listed yet" />
      ) : (
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {doctors.data.map((doctor) => (
            <li key={doctor.id}>
              <DoctorCard
                doctor={doctor}
                action={
                  <Button asChild variant="brand" className="w-full">
                    <Link to={`/student/appointments/new?doctor=${doctor.id}`} aria-label={`Request appointment with ${doctor.name}`}>
                      <CalendarPlus aria-hidden="true" />
                      Request appointment
                    </Link>
                  </Button>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
