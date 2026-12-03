import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test as base, expect, type Browser, type Page } from '@playwright/test'

export { expect }

/** Fails a test if the page logs a console error or throws, unless the test expects it. */
export const test = base.extend<{ allowConsoleErrors: (pattern: RegExp) => void }>({
  allowConsoleErrors: [
    async ({ page }, use) => {
      const allowed: RegExp[] = []
      const errors: string[] = []
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`${msg.text()} @ ${msg.location().url}`)
      })
      page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
      await use((pattern) => allowed.push(pattern))
      const unexpected = errors.filter((e) => !allowed.some((p) => p.test(e)))
      expect(unexpected, 'unexpected console errors').toEqual([])
    },
    { auto: true },
  ],
})

export const password = () => {
  const value = process.env.E2E_DEMO_PASSWORD
  if (!value) throw new Error('global setup did not provide the demo password')
  return value
}

export const email = (name: string) => `${name}@demo.bonita.test`

/** Sign in through the real form. */
export async function signIn(page: Page, name: string, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : '/login')
  await page.getByLabel('Email').fill(email(name))
  await page.getByLabel('Password', { exact: true }).fill(password())
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).not.toHaveURL(/\/login/)
}

/** A separate browser context (own cookies) signed in as `name`: one per role. */
export async function asUser(browser: Browser, name: string, next?: string) {
  const context = await browser.newContext()
  const page = await context.newPage()
  await signIn(page, name, next)
  return { context, page }
}

/** "YYYY-MM-DDTHH:MM" for <input type="datetime-local"> in campus time. */
export function campusInput(date: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

export function campusHour(date = new Date()) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', hour: '2-digit', hourCycle: 'h23' }).format(date))
}

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')

/** Run axe-core in the page (WCAG 2.1 A/AA rules) and return the violations. */
export async function axeViolations(page: Page) {
  await page.addScriptTag({ content: axeSource })
  return page.evaluate(async () => {
    // @ts-expect-error axe is injected above
    const result = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })
    return result.violations.map((v: { id: string; nodes: { target: string[] }[] }) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 3),
    }))
  })
}
