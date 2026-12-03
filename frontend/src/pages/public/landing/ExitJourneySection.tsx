import { useState, type ReactNode } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { Check, Clock, KeyRound, LogIn, LogOut, MapPin, ShieldCheck } from 'lucide-react'
import { QrGlyph } from '@/components/common/Decorations'
import { SectionHeading } from '@/components/common/SectionHeading'
import { Badge } from '@/components/ui/badge'
import { easeOutSoft } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { exitSteps, type ExitStepId } from './content'

/**
 * Scroll-driven story of an exit request. On large screens a phone mock-up
 * stays in view (CSS sticky, no scroll hijacking) and switches screens as each
 * step reaches the middle of the viewport. On small screens every step shows
 * its own screen inline.
 */
export function ExitJourneySection() {
  const [active, setActive] = useState(0)

  return (
    <section id="exits" aria-labelledby="exits-title" className="relative bg-brand-surface py-24 md:py-32">
      <div className="mx-auto max-w-content px-5 sm:px-8">
        <SectionHeading
          id="exits-title"
          eyebrow="Digital exit assistance"
          title={
            <>
              From “may I go?” to <span className="italic text-brand-brown">through the gate</span>
            </>
          }
          lead="Five small steps replace the walk to the warden’s office and the wait by the phone."
        />

        <div className="mt-16 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-20">
          <div className="hidden lg:block">
            <div className="sticky top-[calc(var(--header-height)+3rem)]">
              <PhoneFrame>
                <StepProgress active={active} />
                <ScreenSwitcher stepId={exitSteps[active].id} />
              </PhoneFrame>
            </div>
          </div>

          <ol className="flex flex-col">
            {exitSteps.map((step, index) => (
              <m.li
                key={step.id}
                onViewportEnter={() => setActive(index)}
                viewport={{ margin: '-45% 0px -45% 0px' }}
                className="flex flex-col gap-6 border-l-2 border-brand-brown-dark/10 py-8 pl-8 lg:min-h-[62vh] lg:justify-center lg:py-0"
                aria-current={active === index ? 'step' : undefined}
              >
                <div className="relative">
                  <span
                    className={cn(
                      'absolute top-1 -left-[calc(2rem+1px)] grid size-8 -translate-x-1/2 place-items-center rounded-full border-2 font-heading text-sm font-semibold transition-colors duration-300',
                      active >= index
                        ? 'border-brand-brown-dark bg-brand-brown-dark text-brand-cream'
                        : 'border-brand-brown-dark/20 bg-brand-surface text-brand-brown',
                    )}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <p className="text-sm font-semibold text-brand-brown">
                    Step {index + 1} of {exitSteps.length}
                  </p>
                  <h3 className="mt-2 text-3xl font-semibold">{step.title}</h3>
                  {step.note && (
                    <Badge variant="yellow" className="mt-3">
                      {step.note}
                    </Badge>
                  )}
                  <p className="mt-4 max-w-md text-lg leading-relaxed text-muted-foreground">{step.body}</p>
                </div>
                <div className="lg:hidden">
                  <div className="max-w-sm rounded-[2rem] border border-brand-brown-dark/10 bg-brand-cream p-5">
                    <StepScreen stepId={step.id} />
                  </div>
                </div>
              </m.li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[22rem] rounded-[3rem] bg-brand-brown-dark p-3 shadow-lift">
      <div className="relative flex min-h-[34rem] flex-col gap-5 overflow-hidden rounded-[2.4rem] bg-brand-cream p-6">
        <div className="mx-auto h-1.5 w-20 rounded-full bg-brand-brown-dark/15" aria-hidden="true" />
        {children}
      </div>
    </div>
  )
}

function StepProgress({ active }: { active: number }) {
  return (
    <div className="flex gap-1.5" aria-hidden="true">
      {exitSteps.map((step, index) => (
        <span
          key={step.id}
          className={cn(
            'h-1.5 flex-1 rounded-full transition-colors duration-500',
            index <= active ? 'bg-brand-pink' : 'bg-brand-brown-dark/10',
          )}
        />
      ))}
    </div>
  )
}

function ScreenSwitcher({ stepId }: { stepId: ExitStepId }) {
  const reduceMotion = useReducedMotion()
  return (
    <div className="relative flex-1" aria-hidden="true">
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={stepId}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
          transition={{ duration: 0.35, ease: easeOutSoft }}
        >
          <StepScreen stepId={stepId} />
        </m.div>
      </AnimatePresence>
    </div>
  )
}

/* ---------- Illustrative screens (decorative, sample data) ---------- */

function ScreenRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-brand-surface px-4 py-3">
      <span className="text-brand-brown">{icon}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="ml-auto text-sm font-semibold">{value}</span>
    </div>
  )
}

function StatusPill({ tone, children }: { tone: 'pending' | 'done'; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold',
        tone === 'done' ? 'bg-brand-yellow text-brand-brown-dark' : 'bg-brand-pink/40 text-brand-brown-dark',
      )}
    >
      {tone === 'done' ? <Check className="size-3.5" /> : <Clock className="size-3.5" />}
      {children}
    </span>
  )
}

export function StepScreen({ stepId }: { stepId: ExitStepId }) {
  switch (stepId) {
    case 'request':
      return (
        <div className="flex flex-col gap-3" aria-hidden="true">
          <p className="font-heading text-2xl font-semibold">New exit request</p>
          <ScreenRow icon={<MapPin className="size-4" />} label="Destination" value="Topi bazaar" />
          <ScreenRow icon={<LogOut className="size-4" />} label="Leaving" value="Today, 3:00 pm" />
          <ScreenRow icon={<LogIn className="size-4" />} label="Back by" value="7:30 pm" />
          <div className="rounded-2xl bg-brand-surface px-4 py-3 text-sm text-muted-foreground">Reason: pharmacy and groceries</div>
          <div className="mt-1 rounded-full bg-brand-brown-dark py-3 text-center text-sm font-semibold text-brand-cream">Submit request</div>
        </div>
      )
    case 'guardian':
      return (
        <div className="flex flex-col gap-4" aria-hidden="true">
          <p className="font-heading text-2xl font-semibold">Guardian confirmation</p>
          <div className="rounded-2xl bg-brand-surface p-4">
            <p className="text-xs text-muted-foreground">Secure link sent to</p>
            <p className="mt-1 font-semibold">Parent (primary contact)</p>
            <div className="mt-4 flex gap-2">
              <span className="flex-1 rounded-full bg-brand-yellow py-2 text-center text-sm font-semibold">Confirm</span>
              <span className="flex-1 rounded-full border border-brand-brown-dark/20 py-2 text-center text-sm font-semibold">Decline</span>
            </div>
          </div>
          <StatusPill tone="done">Confirmed by guardian</StatusPill>
        </div>
      )
    case 'warden':
      return (
        <div className="flex flex-col gap-4" aria-hidden="true">
          <p className="font-heading text-2xl font-semibold">Request status</p>
          {[
            { label: 'Submitted', done: true },
            { label: 'Guardian confirmed', done: true },
            { label: 'Approved by warden', done: true },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3">
              <span className="grid size-7 place-items-center rounded-full bg-brand-brown-dark text-brand-cream">
                <Check className="size-4" />
              </span>
              <span className="font-medium">{item.label}</span>
            </div>
          ))}
          <div className="rounded-2xl bg-brand-surface p-4 text-sm">
            <p className="text-xs text-muted-foreground">Warden’s remark</p>
            <p className="mt-1">“Approved. Please be back before curfew.”</p>
          </div>
        </div>
      )
    case 'pass':
      return (
        <div className="flex flex-col items-center gap-4 text-center" aria-hidden="true">
          <StatusPill tone="done">Pass active</StatusPill>
          <div className="rounded-3xl bg-brand-surface p-4 shadow-soft">
            <QrGlyph className="size-44 text-brand-brown-dark" />
          </div>
          <p className="font-mono text-lg font-semibold tracking-widest">7KQ-2MX</p>
          <p className="text-sm text-muted-foreground">Valid today until 8:00 pm</p>
        </div>
      )
    case 'gate':
      return (
        <div className="flex flex-col gap-4" aria-hidden="true">
          <p className="font-heading text-2xl font-semibold">Gate log</p>
          <div className="flex items-center gap-3 rounded-2xl bg-brand-yellow/40 p-4">
            <ShieldCheck className="size-6 text-brand-brown-dark" />
            <div>
              <p className="font-semibold">Pass accepted</p>
              <p className="text-xs text-brand-brown-dark">Verified by gate security</p>
            </div>
          </div>
          <ScreenRow icon={<LogOut className="size-4" />} label="Exit" value="3:04 pm" />
          <ScreenRow icon={<LogIn className="size-4" />} label="Return" value="7:12 pm" />
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <KeyRound className="size-3.5" /> Manual code entry works if the camera is unavailable
          </div>
        </div>
      )
  }
}
