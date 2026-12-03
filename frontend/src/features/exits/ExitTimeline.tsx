import { Check, Circle, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ExitRequest } from '@/types/exits'
import { buildSteps } from './timeline'

const icons = { done: Check, failed: X, current: Circle, todo: Circle }

export function ExitTimeline({ request }: { request: ExitRequest }) {
  const steps = buildSteps(request)
  return (
    <ol aria-label="Request progress" className="flex flex-col">
      {steps.map((step, index) => {
        const Icon = icons[step.state]
        const last = index === steps.length - 1
        return (
          <li key={step.title} className="relative flex gap-4 pb-6 last:pb-0" aria-current={step.state === 'current' ? 'step' : undefined}>
            {!last && <span aria-hidden="true" className="absolute top-9 left-[1.0625rem] h-[calc(100%-2.25rem)] w-0.5 rounded-full bg-brand-sand" />}
            <span
              className={cn(
                'grid size-9 shrink-0 place-items-center rounded-full ring-4 ring-brand-surface',
                step.state === 'done' && 'bg-brand-brown text-white',
                step.state === 'failed' && 'bg-destructive text-white',
                step.state === 'current' && 'bg-brand-yellow text-brand-brown-dark',
                step.state === 'todo' && 'bg-brand-sand text-brand-brown-muted',
              )}
            >
              <Icon className={cn('size-4', (step.state === 'current' || step.state === 'todo') && 'size-3 fill-current')} aria-hidden="true" />
            </span>
            <div className="pt-1.5">
              <p className={cn('font-semibold', step.state === 'todo' && 'text-muted-foreground')}>
                {step.title}
                <span className="sr-only">
                  {' '}({{ done: 'done', failed: 'not passed', current: 'in progress', todo: 'not yet' }[step.state]})
                </span>
              </p>
              {step.detail && <p className="text-sm text-muted-foreground">{step.detail}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
