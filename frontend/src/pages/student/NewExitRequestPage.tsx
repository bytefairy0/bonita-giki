import { Link, useNavigate } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ExitRequestForm } from '@/features/exits/ExitRequestForm'

export default function NewExitRequestPage() {
  const navigate = useNavigate()

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <Link to="/student/exits" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-brand-brown hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All requests
      </Link>
      <PageHeader
        eyebrow="Exit assistance"
        title="Request to leave campus"
        description="Tell your warden where you’re going and when you’ll be back."
      />
      <section className="rounded-[2rem] bg-brand-surface p-6 shadow-soft sm:p-8">
        <ExitRequestForm onSubmitted={(request) => navigate(`/student/exits/${request.id}`, { state: { justSent: true } })} />
      </section>
    </div>
  )
}
