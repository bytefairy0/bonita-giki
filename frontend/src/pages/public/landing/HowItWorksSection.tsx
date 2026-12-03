import { RevealGroup, RevealItem } from '@/components/common/Reveal'
import { SectionHeading } from '@/components/common/SectionHeading'
import { howItWorks } from './content'

export function HowItWorksSection() {
  return (
    <section id="how" aria-labelledby="how-title" className="bg-brand-brown-dark py-24 text-brand-cream md:py-32">
      <div className="mx-auto max-w-content px-5 sm:px-8">
        <SectionHeading
          id="how-title"
          tone="inverted"
          align="center"
          eyebrow="How it works"
          title={
            <>
              Three steps, <span className="italic text-brand-pink">whatever you need</span>
            </>
          }
        />

        <RevealGroup as="ol" stagger={0.12} className="relative mt-16 grid gap-12 md:grid-cols-3 md:gap-8">
          <span
            className="absolute top-10 right-[16%] left-[16%] hidden border-t-2 border-dashed border-brand-cream/25 md:block"
            aria-hidden="true"
          />
          {howItWorks.map((step, index) => (
            <RevealItem as="li" key={step.title} className="relative flex flex-col items-center text-center">
              <span
                className="grid size-20 place-items-center rounded-full bg-brand-yellow font-heading text-4xl font-semibold text-brand-brown-dark italic"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <h3 className="mt-6 text-2xl font-semibold">{step.title}</h3>
              <p className="mt-3 max-w-xs leading-relaxed text-brand-cream/75">{step.body}</p>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  )
}
