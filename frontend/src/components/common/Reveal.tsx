import type { ComponentProps, ElementType } from 'react'
import { m, useReducedMotion } from 'motion/react'
import { fadeIn, fadeUp, revealViewport, staggerChildren } from '@/lib/motion'

type RevealProps = Omit<ComponentProps<typeof m.div>, 'variants' | 'initial' | 'whileInView'> & {
  /** Render as another element, e.g. "section" or "li". */
  as?: 'div' | 'section' | 'li' | 'ul' | 'ol' | 'article' | 'header' | 'p' | 'span'
  /** Delay in seconds before the element animates in. */
  delay?: number
}

/**
 * Fades content in as it scrolls into view. With prefers-reduced-motion the
 * movement is dropped and only a quick opacity change remains.
 */
export function Reveal({ as = 'div', delay = 0, transition, ...props }: RevealProps) {
  const reduceMotion = useReducedMotion()
  const Component = m[as] as ElementType

  return (
    <Component
      initial="hidden"
      whileInView="visible"
      viewport={revealViewport}
      variants={reduceMotion ? fadeIn : fadeUp}
      transition={delay ? { delay, ...transition } : transition}
      {...props}
    />
  )
}

type RevealGroupProps = RevealProps & { stagger?: number }

/** Container that reveals its <RevealItem> children one after another. */
export function RevealGroup({ as = 'div', stagger = 0.08, delay = 0, ...props }: RevealGroupProps) {
  const Component = m[as] as ElementType

  return (
    <Component
      initial="hidden"
      whileInView="visible"
      viewport={revealViewport}
      variants={staggerChildren(stagger, delay)}
      {...props}
    />
  )
}

/** Child of <RevealGroup>; inherits the parent's animation state. */
export function RevealItem({ as = 'div', ...props }: Omit<RevealProps, 'delay'>) {
  const reduceMotion = useReducedMotion()
  const Component = m[as] as ElementType

  return <Component variants={reduceMotion ? fadeIn : fadeUp} {...props} />
}
