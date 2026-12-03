import { Link } from 'react-router'
import { Blob, Sparkle } from '@/components/common/Decorations'
import { Reveal } from '@/components/common/Reveal'
import { Button } from '@/components/ui/button'

export function CtaSection() {
  return (
    <section aria-labelledby="cta-title" className="px-5 py-24 sm:px-8 md:py-32">
      <Reveal className="relative isolate mx-auto max-w-content overflow-hidden rounded-[3rem] bg-brand-pink px-6 py-16 text-center sm:px-12 md:py-24">
        <Blob className="absolute -top-28 -left-24 -z-10 size-80 fill-brand-yellow/60" />
        <Blob variant="b" className="absolute -right-24 -bottom-32 -z-10 size-96 fill-brand-surface/40" />
        <Sparkle className="mx-auto size-8 fill-brand-brown-dark" />
        <h2 id="cta-title" className="mx-auto mt-6 max-w-3xl text-display-lg font-semibold text-brand-brown-dark">
          Less waiting around. <span className="italic">More getting on with your day.</span>
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-brand-brown-dark">
          Sign in with your demo account to try the student, warden, gate or doctor view.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="border-brand-brown-dark/40 hover:bg-brand-surface/50">
            <a href="#healthcare">Explore healthcare</a>
          </Button>
        </div>
      </Reveal>
    </section>
  )
}
