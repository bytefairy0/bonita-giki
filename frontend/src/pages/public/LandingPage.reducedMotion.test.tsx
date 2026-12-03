/*
 * Kept in its own file on purpose: Motion reads prefers-reduced-motion once per
 * module load, and Vitest isolates modules per test file. The preference must
 * therefore be set before anything renders.
 */
import { screen } from '@testing-library/react'
import { vi } from 'vitest'
import * as healthService from '@/services/healthService'
import { motionPreference } from '@/test/setup'
import { renderRoute } from '@/test/utils'

beforeEach(() => {
  motionPreference.reduce = true
  vi.spyOn(healthService, 'fetchHealth').mockResolvedValue({ status: 'ok', database: 'ok' })
})

describe('landing page with prefers-reduced-motion', () => {
  it('uses fades only, never movement, for entrance animations', () => {
    renderRoute('/')

    const heading = screen.getByRole('heading', { level: 1, name: /step out/i })
    expect(heading.style.transform).not.toMatch(/translate/)

    const revealed = document.querySelectorAll<HTMLElement>('#main-content [style*="opacity"]')
    expect(revealed.length).toBeGreaterThan(0)
    for (const element of revealed) {
      expect(element.style.transform, element.outerHTML.slice(0, 80)).not.toMatch(/translate/)
    }
  })

  it('still renders every section', () => {
    renderRoute('/')

    for (const id of ['exits', 'healthcare', 'how', 'roles', 'privacy']) {
      expect(document.getElementById(id)).not.toBeNull()
    }
  })
})
