import { PageHeader } from '@/components/common/PageHeader'
import { ErrorBlock, LoadingBlock } from '@/components/common/QueryStatus'
import { AvailableNowToggle } from '@/features/healthcare/AvailableNowToggle'
import { useMyDoctorProfile } from '@/features/healthcare/queries'
import { ScheduleEditor } from '@/features/healthcare/ScheduleEditor'

export default function AvailabilityPage() {
  const me = useMyDoctorProfile()
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <PageHeader eyebrow="Healthcare" title="My availability" description="Students can request appointments inside these hours." />
      {me.isPending ? (
        <LoadingBlock label="Loading your schedule…" />
      ) : me.isError ? (
        <ErrorBlock error={me.error} onRetry={() => void me.refetch()} />
      ) : (
        <>
          <section className="rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
            <AvailableNowToggle doctor={me.data} />
          </section>
          <section aria-labelledby="weekly" className="flex flex-col gap-4">
            <h2 id="weekly" className="text-2xl font-semibold">
              Weekly schedule
            </h2>
            <ScheduleEditor initial={me.data.availability_slots} />
          </section>
        </>
      )}
    </div>
  )
}
