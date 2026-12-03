import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import * as healthService from '@/services/healthService'
import { findA11yViolations, renderRoute } from '@/test/utils'
import { exitSteps, roles } from './landing/content'

beforeEach(() => {
  vi.spyOn(healthService, 'fetchHealth').mockResolvedValue({ status: 'ok', database: 'ok' })
})

describe('landing page', () => {
  it('has exactly one h1 and a heading for every narrative section', () => {
    renderRoute('/')

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    for (const name of [
      /two everyday problems/i,
      /from “may i go\?” to through the gate/i,
      /know who is on duty/i,
      /three steps/i,
      /everyone gets their screen/i,
      /where you go and how you feel/i,
      /less waiting around/i,
    ]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
    }
  })

  it('labels each landmark section by its heading', () => {
    renderRoute('/')

    for (const id of ['exits', 'healthcare', 'how', 'roles', 'privacy']) {
      const section = document.getElementById(id)
      expect(section).not.toBeNull()
      const labelId = section!.getAttribute('aria-labelledby')!
      expect(document.getElementById(labelId)?.tagName).toBe('H2')
    }
  })

  it('tells the full exit story in order', () => {
    renderRoute('/')

    const exits = document.getElementById('exits')!
    const stepTitles = within(exits)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent)
    expect(stepTitles).toEqual(exitSteps.map((s) => s.title))
  })

  it('shows the emergency notice in the healthcare section', () => {
    renderRoute('/')

    const healthcare = document.getElementById('healthcare')!
    const notice = within(healthcare).getByRole('complementary', { name: /in an emergency/i })
    expect(notice).toHaveTextContent(/go straight to the medical center/i)
  })

  it('explains that wardens never see appointment reasons after curfew', () => {
    renderRoute('/')

    expect(screen.getByText('Never the reason or any medical detail.')).toBeInTheDocument()
  })

  it('marks illustrative doctor data as sample data', () => {
    renderRoute('/')

    expect(within(document.getElementById('healthcare')!).getByText('Sample data')).toBeInTheDocument()
  })

  it('switches role details with the mouse and the keyboard', async () => {
    const user = userEvent.setup()
    renderRoute('/')

    const tablist = screen.getByRole('tablist')
    expect(within(tablist).getAllByRole('tab')).toHaveLength(roles.length)
    expect(screen.getByRole('tabpanel')).toHaveTextContent(/other students’ requests/i)

    await user.click(screen.getByRole('tab', { name: 'Warden' }))
    expect(screen.getByRole('tab', { name: 'Warden' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent(/appointment reasons or medical notes/i)

    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Gate security' })).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveTextContent(/any healthcare information/i)
  })

  it('has no detectable accessibility violations', async () => {
    const { container } = renderRoute('/')

    expect(await findA11yViolations(container)).toEqual([])
  })
})
