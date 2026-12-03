import { EyeOff, FileText, Moon, Stethoscope } from 'lucide-react'
import { EmergencyNotice } from '@/components/common/EmergencyNotice'
import { Reveal, RevealGroup, RevealItem } from '@/components/common/Reveal'
import { SectionHeading } from '@/components/common/SectionHeading'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { healthcareFeatures, sampleDoctors } from './content'

export function HealthcareSection() {
  return (
    <section id="healthcare" aria-labelledby="healthcare-title" className="relative py-24 md:py-32">
      <div className="mx-auto max-w-content px-5 sm:px-8">
        <div className="grid gap-14 lg:grid-cols-2 lg:items-center lg:gap-20">
          <div className="flex flex-col gap-10">
            <SectionHeading
              id="healthcare-title"
              eyebrow="Healthcare access"
              title={
                <>
                  Know who is on duty <span className="italic text-brand-brown">before you go</span>
                </>
              }
              lead="The Medical Center has a small team. Seeing their availability and sending a request first saves everyone a wasted trip."
            />
            <RevealGroup as="ul" className="grid gap-6 sm:grid-cols-3 lg:grid-cols-1">
              {healthcareFeatures.map((feature) => (
                <RevealItem as="li" key={feature.title} className="border-l-4 border-brand-pink pl-5">
                  <h3 className="font-sans text-lg font-bold">{feature.title}</h3>
                  <p className="mt-1 leading-relaxed text-muted-foreground">{feature.body}</p>
                </RevealItem>
              ))}
            </RevealGroup>
          </div>

          <DirectoryPreview />
        </div>

        <AfterCurfewRouting />
        <EmergencyNotice />
      </div>
    </section>
  )
}

function DirectoryPreview() {
  const statusStyles = {
    'on-duty': 'bg-brand-yellow',
    'on-call': 'bg-brand-pink',
    off: 'bg-brand-brown-dark/20',
  } as const

  return (
    <Reveal className="relative isolate">
      <div
        className="absolute inset-0 -z-10 translate-x-4 translate-y-4 rotate-2 rounded-[2.5rem] bg-brand-pink/40"
        aria-hidden="true"
      />
      <figure className="relative rounded-[2.5rem] bg-brand-surface p-6 shadow-lift sm:p-8">
        <figcaption className="flex items-center justify-between gap-4">
          <span className="font-heading text-2xl font-semibold">MC doctors</span>
          <Badge variant="sand">Sample data</Badge>
        </figcaption>
        <ul className="mt-6 flex flex-col gap-3">
          {sampleDoctors.map((doctor) => (
            <li key={doctor.name} className="flex items-center gap-4 rounded-3xl bg-brand-cream p-4">
              <span
                className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-sand font-heading text-lg font-semibold text-brand-brown"
                aria-hidden="true"
              >
                {doctor.initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{doctor.name}</p>
                <p className="text-sm text-muted-foreground">{doctor.specialty}</p>
              </div>
              <p className="flex items-center gap-2 text-right text-sm font-medium">
                <span className={cn('size-2.5 shrink-0 rounded-full', statusStyles[doctor.status])} aria-hidden="true" />
                {doctor.statusText}
              </p>
            </li>
          ))}
        </ul>
      </figure>
    </Reveal>
  )
}

function AfterCurfewRouting() {
  return (
    <Reveal className="mt-24 rounded-[2.5rem] bg-brand-sand p-6 sm:p-10 md:mt-32 md:p-14">
      <div className="flex flex-col gap-3 md:max-w-2xl">
        <p className="flex items-center gap-2 text-sm font-bold text-brand-brown">
          <Moon className="size-4" aria-hidden="true" /> After curfew
        </p>
        <h3 className="text-display-md font-semibold">One request, two very different messages</h3>
        <p className="text-lg leading-relaxed text-muted-foreground">
          When you request an MC visit after curfew, the doctor and the on-duty warden are both told at
          once, but they are not told the same thing.
        </p>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl bg-brand-surface p-6">
          <p className="flex items-center gap-2 font-semibold">
            <Stethoscope className="size-5 text-brand-brown" aria-hidden="true" /> The doctor sees
          </p>
          <ul className="mt-4 flex flex-col gap-2 text-muted-foreground">
            <li className="flex gap-2">
              <FileText className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> Your reason for the visit
            </li>
            <li className="flex gap-2">
              <FileText className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> Your preferred time
            </li>
          </ul>
        </div>
        <div className="rounded-3xl bg-brand-brown-dark p-6 text-brand-cream">
          <p className="flex items-center gap-2 font-semibold">
            <EyeOff className="size-5 text-brand-yellow" aria-hidden="true" /> The warden sees
          </p>
          <ul className="mt-4 flex flex-col gap-2 text-brand-cream/80">
            <li>That you need to visit the Medical Center after curfew.</li>
            <li className="font-semibold text-brand-cream">Never the reason or any medical detail.</li>
          </ul>
        </div>
      </div>
    </Reveal>
  )
}
