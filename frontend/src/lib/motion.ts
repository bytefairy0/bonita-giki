import type { Transition, Variants } from 'motion/react'

/**
 * Shared motion language. Keep durations short and easing soft; every
 * component must also work with reduced motion (see <Reveal>).
 */
export const easeOutSoft: Transition['ease'] = [0.22, 1, 0.36, 1]

export const durations = {
  fast: 0.2,
  base: 0.5,
  slow: 0.8,
} as const

/** Fade + rise, used for section reveals. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: durations.base, ease: easeOutSoft } },
}

/** Opacity only: the reduced-motion fallback for fadeUp. */
export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: durations.fast } },
}

/** Parent variant that staggers its children's entrance. */
export function staggerChildren(stagger = 0.08, delay = 0): Variants {
  return {
    hidden: {},
    visible: { transition: { staggerChildren: stagger, delayChildren: delay } },
  }
}

/** Viewport settings for whileInView: animate once when ~25% visible. */
export const revealViewport = { once: true, amount: 0.25 } as const
