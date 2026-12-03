import { expect, signIn, test } from './fixtures'

test('the public landing page loads cleanly', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: /In an emergency/ }).first()).toBeVisible()
})

test('visitors are sent to sign in and brought back afterwards', async ({ page }) => {
  await page.goto('/student/exits')
  await expect(page).toHaveURL(/\/login\?next=%2Fstudent%2Fexits/)
  await page.getByLabel('Email').fill('student.zoya@demo.bonita.test')
  await page.getByLabel('Password', { exact: true }).fill(process.env.E2E_DEMO_PASSWORD!)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/student\/exits$/)
})

test('a wrong password shows one generic message', async ({ page, allowConsoleErrors }) => {
  allowConsoleErrors(/400 \(Bad Request\)/)
  await page.goto('/login')
  await page.getByLabel('Email').fill('student.zoya@demo.bonita.test')
  await page.getByLabel('Password', { exact: true }).fill('definitely-wrong')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toContainText('don’t match an account')
})

test('a student cannot open another role’s area, in the UI or the API', async ({ page }) => {
  await signIn(page, 'student.zoya')
  await page.goto('/warden/requests')
  await expect(page.getByRole('heading', { name: 'This area isn’t part of your role' })).toBeVisible()
  for (const url of ['/api/curfew-alerts/', '/api/gate-passes/movements/', '/api/manage/stats/']) {
    expect((await page.request.get(url)).status(), url).toBe(403)
  }
})

test('signing out ends the session', async ({ page }) => {
  await signIn(page, 'student.zoya')
  await page.getByRole('button', { name: 'Sign out' }).first().click()
  await expect(page).not.toHaveURL(/\/student/)
  expect(await (await page.request.get('/api/auth/me/')).json()).toBeNull()
  await page.goto('/student')
  await expect(page).toHaveURL(/\/login/)
})
