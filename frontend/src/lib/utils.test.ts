import { cn } from './utils'

describe('cn', () => {
  it('keeps custom display font sizes next to text colours', () => {
    const classes = cn('text-display-md font-semibold', 'text-brand-cream').split(' ')

    expect(classes).toContain('text-display-md')
    expect(classes).toContain('text-brand-cream')
  })

  it('lets a later display size override an earlier one', () => {
    expect(cn('text-display-md', 'text-display-xl')).toBe('text-display-xl')
  })

  it('resolves conflicting custom shadows', () => {
    expect(cn('shadow-soft', 'shadow-lift')).toBe('shadow-lift')
  })
})
