import { useRef } from 'react'
import { Link } from 'react-router'
import { ArrowDown, BadgeCheck, Stethoscope } from 'lucide-react'
import { m, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { Blob, QrGlyph, Sparkle, Squiggle } from '@/components/common/Decorations'
import { Button } from '@/components/ui/button'
import { easeOutSoft } from '@/lib/motion'

export function HeroSection() {
  const ref = useRef<HTMLElement>(null)
  const reduceMotion = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  // Gentle parallax on decorative shapes only; disabled for reduced motion.
  const blobY = useTransform(scrollYProgress, [0, 1], [0, reduceMotion ? 0 : 120])
  const blobYSlow = useTransform(scrollYProgress, [0, 1], [0, reduceMotion ? 0 : -60])

  const enter = (delay: number) =>
    reduceMotion
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2, delay } }
      : {
          initial: { opacity: 0, y: 28 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.7, ease: easeOutSoft, delay },
        }

  return (
    <section
      ref={ref}
      aria-labelledby="hero-title"
      className="relative isolate -mt-(--header-height) overflow-hidden pt-(--header-height)"
    >
      <m.div style={{ y: blobY }} className="absolute -top-24 -right-32 -z-10 size-[34rem] sm:size-[42rem]">
        <Blob className="size-full fill-brand-pink/35" />
      </m.div>
      <m.div style={{ y: blobYSlow }} className="absolute top-[55%] -left-40 -z-10 size-[26rem]">
        <Blob variant="b" className="size-full fill-brand-yellow/30" />
      </m.div>

      <div className="mx-auto grid max-w-content items-center gap-14 px-5 pt-12 pb-20 sm:px-8 md:pt-20 lg:grid-cols-[1.15fr_0.85fr] lg:pb-28">
        <div className="flex flex-col items-start gap-7">
          <m.p
            {...enter(0)}
            className="inline-flex items-center gap-2 rounded-full border border-brand-brown-dark/15 bg-brand-surface/70 px-4 py-1.5 text-sm font-semibold text-brand-brown backdrop-blur"
          >
            <Sparkle className="size-3.5 fill-brand-pink" />
            For the women of GIKI
          </m.p>

          <m.h1 {...enter(0.08)} id="hero-title" className="text-display-xl font-semibold">
            Step out. <span className="relative inline-block italic text-brand-brown">
              Get care.
              <Squiggle className="absolute -bottom-2 left-0 h-3 w-full stroke-brand-pink" />
            </span>{' '}
            Skip the runaround.
          </m.h1>

          <m.p {...enter(0.16)} className="max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
            Bonita GIKI turns exit permissions into a digital pass and brings the Medical Center a tap
            closer, while keeping where you go and how you feel strictly apart.
          </m.p>

          <m.div {...enter(0.24)} className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link to="/login">Sign in</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#exits">
                See how it works
                <ArrowDown />
              </a>
            </Button>
          </m.div>

          <m.p {...enter(0.32)} className="text-sm text-brand-brown">
            Academic prototype · synthetic data only
          </m.p>
        </div>

        <HeroVisual reduceMotion={Boolean(reduceMotion)} />
      </div>
    </section>
  )
}

function HeroVisual({ reduceMotion }: { reduceMotion: boolean }) {
  const float = (distance: number, duration: number) =>
    reduceMotion
      ? {}
      : { animate: { y: [0, -distance, 0] }, transition: { duration, repeat: Infinity, ease: 'easeInOut' as const } }

  return (
    <m.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, rotate: -2 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ duration: 0.9, ease: easeOutSoft, delay: 0.2 }}
      className="relative mx-auto w-full max-w-sm"
      aria-hidden="true"
    >
      {/* The pass */}
      <div className="relative rotate-2 rounded-[2rem] bg-brand-brown-dark p-6 text-brand-cream shadow-lift">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold tracking-[0.2em] text-brand-yellow uppercase">Gate pass</p>
          <span className="rounded-full bg-brand-yellow px-3 py-1 text-xs font-bold text-brand-brown-dark">Approved</span>
        </div>
        <p className="mt-5 font-heading text-3xl font-semibold">Topi bazaar</p>
        <p className="mt-1 text-sm text-brand-cream/70">Day out · back by 7:30 pm</p>
        <div className="mt-6 rounded-2xl bg-brand-cream p-4 text-brand-brown-dark">
          <QrGlyph className="mx-auto size-40" />
        </div>
        <div className="mt-5 flex items-center justify-between text-xs text-brand-cream/70">
          <span>Code 7KQ-2MX</span>
          <span>Valid until 8:00 pm</span>
        </div>
      </div>

      {/* Floating status chips */}
      <m.div
        {...float(8, 5)}
        className="absolute -top-8 -left-4 z-10 flex items-center gap-2.5 rounded-2xl bg-brand-surface px-4 py-3 shadow-lift sm:-left-12"
      >
        <span className="grid size-9 place-items-center rounded-full bg-brand-yellow/50">
          <BadgeCheck className="size-5 text-brand-brown-dark" />
        </span>
        <span className="text-sm leading-tight">
          <span className="block font-semibold">Warden approved</span>
          <span className="text-muted-foreground">2 minutes ago</span>
        </span>
      </m.div>

      <m.div
        {...float(10, 6.5)}
        className="absolute -right-3 -bottom-14 z-10 flex items-center gap-2.5 rounded-2xl bg-brand-pink px-4 py-3 shadow-lift sm:-right-10"
      >
        <span className="grid size-9 place-items-center rounded-full bg-brand-surface/70">
          <Stethoscope className="size-5 text-brand-brown-dark" />
        </span>
        <span className="text-sm leading-tight text-brand-brown-dark">
          <span className="block font-semibold">MC doctor on duty</span>
          <span className="text-brand-brown-dark">until 10 pm</span>
        </span>
      </m.div>
    </m.div>
  )
}
