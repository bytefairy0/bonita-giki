import { asUser, campusHour, campusInput, expect, test } from './fixtures'

const day = campusHour() >= 7 && campusHour() <= 19

test.describe('digital exit assistance', () => {
  test('request → warden approval → QR pass → gate exit and return', async ({ browser }) => {
    test.skip(!day, 'The gate part needs a short daytime trip that starts now (campus 07:00–19:59).')

    // Student: a short trip starting in 10 minutes (its pass is already open).
    const student = await asUser(browser, 'student.zoya', '/student/exits/new')
    await student.page.getByLabel('Destination').fill('Topi bazaar (E2E)')
    await student.page.getByLabel('Leaving at').fill(campusInput(new Date(Date.now() + 10 * 60_000)))
    await student.page.getByLabel('Back by').fill(campusInput(new Date(Date.now() + 70 * 60_000)))
    await student.page.getByLabel('Reason').fill('Stationery for the lab')
    await student.page.getByRole('button', { name: 'Send request' }).click()
    await expect(student.page.getByText('Request sent.')).toBeVisible()
    await expect(student.page.getByText('Waiting for warden').first()).toBeVisible()
    const requestUrl = student.page.url()

    // Warden of Jasmine Hall approves from the queue.
    const warden = await asUser(browser, 'warden.jasmine', '/warden/requests')
    await warden.page.getByRole('link', { name: /Zoya Tariq.*Topi bazaar \(E2E\)/ }).click()
    await expect(warden.page.getByText('Stationery for the lab')).toBeVisible() // wardens see the reason
    await warden.page.getByRole('button', { name: 'Approve' }).click()
    await expect(warden.page.getByText('Approved', { exact: true })).toBeVisible()

    // Student sees the pass.
    await student.page.goto(requestUrl)
    const code = (await student.page.getByText(/^[A-Z2-9]{3}-[A-Z2-9]{3}$/).textContent())!.trim()
    await expect(student.page.getByRole('img', { name: 'QR code for your gate pass' })).toBeVisible()

    // Gate: verify, record exit, then return; a third check is refused.
    const gate = await asUser(browser, 'gate.main', '/security/verify')
    const check = async () => {
      await gate.page.getByLabel('Or type the code').fill(code.toLowerCase().replace('-', ''))
      await gate.page.getByRole('button', { name: 'Check' }).click()
    }
    await check()
    await expect(gate.page.getByRole('heading', { name: 'Allow exit' })).toBeVisible()
    await expect(gate.page.getByText('Stationery for the lab')).toHaveCount(0) // gate never sees the reason
    await gate.page.getByRole('button', { name: 'Record exit' }).click()
    await expect(gate.page.getByText('Exit recorded')).toBeVisible()

    await check()
    await expect(gate.page.getByRole('heading', { name: 'Allow return' })).toBeVisible()
    await gate.page.getByRole('button', { name: 'Record return' }).click()
    await expect(gate.page.getByText('Return recorded')).toBeVisible()

    await check()
    await expect(gate.page.getByRole('heading', { name: 'Do not allow' })).toBeVisible()

    await student.page.reload()
    await expect(student.page.getByText('Completed').first()).toBeVisible()
    for (const ctx of [student, warden, gate]) await ctx.context.close()
  })

  test('guardian confirms through the emailed link, then the warden sees it', async ({ page, browser }) => {
    const link = process.env.E2E_GUARDIAN_LINK!
    await page.goto(link)
    await expect(page.getByRole('heading', { name: 'Is Hira’s trip okay with you?' })).toBeVisible()
    await page.getByRole('button', { name: 'Yes, I confirm' }).click()
    await expect(page.getByText('Thank you, your answer is saved')).toBeVisible()
    await page.goto(link)
    await expect(page.getByText('This link has already been answered.')).toBeVisible()

    const warden = await asUser(browser, 'warden.rose', '/warden/requests')
    await warden.page.getByRole('link', { name: /Hira Aslam/ }).click()
    await expect(warden.page.getByText('Confirmed by mother')).toBeVisible()
    await warden.context.close()
  })

  test('an altered QR payload is rejected at the gate', async ({ page, allowConsoleErrors }) => {
    allowConsoleErrors(/409 \(Conflict\)/)
    await page.goto('/login?next=%2Fsecurity%2Fverify')
    await page.getByLabel('Email').fill('gate.north@demo.bonita.test')
    await page.getByLabel('Password', { exact: true }).fill(process.env.E2E_DEMO_PASSWORD!)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.getByLabel('Or type the code').fill('forgedtoken:forgedsignature')
    await page.getByRole('button', { name: 'Check' }).click()
    await expect(page.getByRole('alert')).toContainText('not a valid gate pass')
  })
})
