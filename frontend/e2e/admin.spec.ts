import { asUser, expect, test } from './fixtures'

test('admin publishes the emergency notice and the change is audited', async ({ browser, page }) => {
  const admin = await asUser(browser, 'admin', '/manage')
  await expect(admin.page.getByRole('heading', { name: 'Activity overview' })).toBeVisible()
  await admin.page.getByLabel('Title').fill('E2E: MC emergency line ext. 2222')
  await admin.page.getByRole('button', { name: 'Publish notice' }).click()
  await expect(admin.page.getByText(/Notice updated/)).toBeVisible()

  // A signed-out visitor sees it on the landing page.
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'E2E: MC emergency line ext. 2222' })).toBeVisible()

  await admin.page.goto('/manage/audit')
  await admin.page.getByLabel('Action').selectOption('emergency_notice')
  await expect(admin.page.getByRole('cell', { name: 'emergency_notice.updated' })).toBeVisible()
  await admin.context.close()
})
