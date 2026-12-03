import { axeViolations, expect, signIn, test } from './fixtures'

/** Pages to sweep, grouped by who can open them. */
const PAGES: { user: string | null; paths: string[] }[] = [
  { user: null, paths: ['/', '/login'] },
  { user: 'student.ayesha', paths: ['/student', '/student/exits', '/student/exits/new', '/student/pass', '/student/doctors', '/student/appointments', '/student/appointments/new', '/student/notifications'] },
  { user: 'warden.rose', paths: ['/warden', '/warden/requests', '/warden/alerts'] },
  { user: 'gate.main', paths: ['/security', '/security/verify', '/security/log'] },
  { user: 'dr.farah', paths: ['/doctor', '/doctor/requests', '/doctor/availability'] },
  { user: 'admin', paths: ['/manage', '/manage/audit'] },
]

for (const viewport of [
  { name: 'phone', width: 375, height: 812 },
  { name: 'desktop', width: 1280, height: 800 },
]) {
  for (const group of PAGES) {
    test(`${viewport.name}: ${group.user ?? 'visitor'} pages fit the screen and pass axe`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      if (group.user) await signIn(page, group.user)
      for (const path of group.paths) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
        await page.waitForLoadState('networkidle')
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect(overflow, `${path} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0)
        expect(await axeViolations(page), `axe on ${path}`).toEqual([])
      }
    })
  }
}
