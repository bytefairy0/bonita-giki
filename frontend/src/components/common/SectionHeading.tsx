import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Reveal } from './Reveal'

interface SectionHeadingProps {
  id?: string
  eyebrow: string
  title: ReactNode
  lead?: ReactNode
  align?: 'left' | 'center'
  tone?: 'default' | 'inverted'
  className?: string
}

/** Eyebrow + editorial heading + lead paragraph, shared by landing sections. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  lead,
  align = 'left',
  tone = 'default',
  className,
}: SectionHeadingProps) {
  const inverted = tone === 'inverted'

  return (
    <Reveal
      as="div"
      className={cn('flex max-w-3xl flex-col gap-4', align === 'center' && 'mx-auto items-center text-center', className)}
    >
      <p
        className={cn(
          'text-xs font-bold tracking-[0.2em] uppercase',
          inverted ? 'text-brand-yellow' : 'text-brand-brown',
        )}
      >
        {eyebrow}
      </p>
      <h2 id={id} className={cn('text-display-md font-semibold', inverted && 'text-brand-cream')}>
        {title}
      </h2>
      {lead && (
        <p className={cn('max-w-2xl text-lg leading-relaxed', inverted ? 'text-brand-cream/80' : 'text-muted-foreground')}>
          {lead}
        </p>
      )}
    </Reveal>
  )
}
