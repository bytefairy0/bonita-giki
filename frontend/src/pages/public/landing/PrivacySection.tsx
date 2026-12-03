import { HeartPulse, Route } from 'lucide-react'
import { Reveal, RevealGroup, RevealItem } from '@/components/common/Reveal'
import { SectionHeading } from '@/components/common/SectionHeading'
import { privacyPrinciples } from './content'

export function PrivacySection() {
  return (
    <section id="privacy" aria-labelledby="privacy-title" className="bg-brand-surface py-24 md:py-32">
      <div className="mx-auto max-w-content px-5 sm:px-8">
        <SectionHeading
          id="privacy-title"
          eyebrow="Privacy and safety"
          align="center"
          title={
            <>
              Where you go and how you feel <span className="italic text-brand-brown">never meet</span>
            </>
          }
          lead="Movement records and health records are kept apart by design, and access is checked by the server on every request, not just hidden in the interface."
        />

        <Reveal className="relative mx-auto mt-16 grid max-w-4xl gap-4 md:grid-cols-2 md:gap-0">
          <div className="rounded-[2.5rem] bg-brand-cream p-8 md:rounded-r-none md:pr-14">
            <Route className="size-8 text-brand-brown" aria-hidden="true" />
            <h3 className="mt-4 text-2xl font-semibold">Movement records</h3>
            <p className="mt-2 text-muted-foreground">Exit requests, passes, gate scans.</p>
            <p className="mt-4 text-sm font-semibold">Seen by: you, your warden, gate security</p>
          </div>
          <div className="rounded-[2.5rem] bg-brand-pink/30 p-8 md:rounded-l-none md:pl-14">
            <HeartPulse className="size-8 text-brand-brown-dark" aria-hidden="true" />
            <h3 className="mt-4 text-2xl font-semibold">Health records</h3>
            <p className="mt-2 text-brand-brown-dark">Appointment reasons, doctor responses.</p>
            <p className="mt-4 text-sm font-semibold">Seen by: you and the doctor you asked</p>
          </div>
          <span className="mx-auto rounded-full bg-brand-brown-dark px-4 py-2 text-xs font-bold tracking-wide text-brand-cream uppercase shadow-lift md:absolute md:top-full md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2">
            Kept separate
          </span>
        </Reveal>

        <RevealGroup as="ul" className="mx-auto mt-16 grid max-w-5xl gap-8 md:grid-cols-3">
          {privacyPrinciples.map((principle) => (
            <RevealItem as="li" key={principle.title}>
              <h3 className="font-sans text-lg font-bold">{principle.title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{principle.body}</p>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  )
}
