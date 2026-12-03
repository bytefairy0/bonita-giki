import { createCn } from 'cn/config'

/**
 * Merge Tailwind classes, letting later classes win over conflicting ones.
 *
 * Custom theme utilities must be registered here, otherwise the merger
 * guesses their group. For example, it would treat `text-display-md` as a
 * text colour and drop it when `text-brand-cream` is also present.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      'font-size': [{ text: ['display-xl', 'display-lg', 'display-md'] }],
      shadow: [{ shadow: ['soft', 'lift'] }],
    },
  },
})
