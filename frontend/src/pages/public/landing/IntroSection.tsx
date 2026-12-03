import { ArrowRight } from 'lucide-react'
import { Reveal, RevealGroup, RevealItem } from '@/components/common/Reveal'
import { problems } from './content'

export function IntroSection() {
  return (
    <section aria-labelledby="intro-title" className="mx-auto max-w-content px-5 py-24 sm:px-8 md:py-32">
      <Reveal as="div" className="max-w-4xl">
        <p className="text-xs font-bold tracking-[0.2em] text-brand-brown uppercase">Why it exists</p>
        <h2 id="intro-title" className="mt-4 text-display-lg font-semibold">
          Two everyday problems. <span className="text-brand-brown-muted italic">One calm platform.</span>
        </h2>
      </Reveal>

      <RevealGroup as="ol" className="mt-16 grid gap-10 md:mt-20">
        {problems.map((item) => (
          <RevealItem
            as="li"
            key={item.number}
            className="grid gap-6 border-t border-brand-brown-dark/15 pt-10 md:grid-cols-[7rem_1fr_1fr] md:gap-10"
          >
            <span className="font-heading text-6xl leading-none font-light text-brand-pink italic" aria-hidden="true">
              {item.number}
            </span>
            <div>
              <h3 className="text-2xl font-semibold">{item.problem}</h3>
              <p className="mt-3 leading-relaxed text-muted-foreground">{item.detail}</p>
            </div>
            <p className="flex items-start gap-3 self-end rounded-3xl bg-brand-sand p-6 text-lg leading-snug font-medium">
              <ArrowRight className="mt-1 size-5 shrink-0 text-brand-brown" aria-hidden="true" />
              {item.answer}
            </p>
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  )
}
