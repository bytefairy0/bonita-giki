import { asUser, campusInput, expect, test } from './fixtures'

const SECRET = 'E2E private symptom: stomach cramps'
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Next date (from tomorrow) at 22:30 campus time on one of the doctor's evening duty days. */
function nextEveningSlot(days: number[]): Date {
  for (let offset = 1; offset <= 7; offset++) {
    const candidate = new Date(Date.now() + offset * 86_400_000)
    const weekday = WEEKDAYS.indexOf(
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', weekday: 'short' }).format(candidate),
    )
    if (days.includes(weekday)) {
      // 22:30 in Asia/Karachi (UTC+5, no DST) is 17:30 UTC.
      const [y, m, d] = campusInput(candidate).slice(0, 10).split('-').map(Number)
      return new Date(Date.UTC(y, m - 1, d, 17, 30))
    }
  }
  throw new Error('No evening slot found in the next week')
}

test('after-curfew appointment: doctor and warden are told, the warden never learns why', async ({ browser }) => {
  const student = await asUser(browser, 'student.ayesha', '/student/doctors')
  const doctors = (await (await student.page.request.get('/api/doctors/')).json()) as {
    id: number
    name: string
    availability_slots: { day_of_week: number; end_time: string }[]
  }[]
  const zainab = doctors.find((d) => d.name.startsWith('Zainab'))!
  const when = nextEveningSlot(zainab.availability_slots.filter((s) => s.end_time >= '23:00').map((s) => s.day_of_week))

  await student.page.getByRole('link', { name: `Request appointment with ${zainab.name}` }).click()
  await student.page.getByLabel('Preferred time').fill(campusInput(when))
  await expect(student.page.getByText(/on-duty warden will be told/)).toBeVisible()
  await student.page.getByLabel('Reason').fill(SECRET)
  await student.page.getByRole('button', { name: 'Send request' }).click()
  await expect(student.page.getByText(`Request sent to ${zainab.name}.`)).toBeVisible()
  await expect(student.page.getByText(/your hostel’s on-duty warden was told/)).toBeVisible()
  const appointmentId = student.page.url().split('/').pop()

  // Warden: sees who and when, never why; the appointment API is closed to her.
  const warden = await asUser(browser, 'warden.rose', '/warden/alerts')
  await expect(warden.page.getByText('Ayesha Khan')).toBeVisible()
  await expect(warden.page.locator('body')).not.toContainText('stomach')
  await expect(warden.page.locator('body')).not.toContainText(zainab.name)
  expect((await warden.page.request.get(`/api/appointments/${appointmentId}/`)).status()).toBe(403)
  await warden.page.getByRole('button', { name: 'Mark as seen: Ayesha Khan' }).click()
  await expect(warden.page.getByText(/^Seen/)).toBeVisible()

  // Gate staff cannot read it either.
  const gate = await asUser(browser, 'gate.main')
  expect((await gate.page.request.get(`/api/appointments/${appointmentId}/`)).status()).toBe(403)

  // Doctor: sees the reason and accepts.
  const doctor = await asUser(browser, 'dr.zainab', '/doctor/requests')
  await doctor.page.getByRole('link', { name: /Ayesha Khan/ }).click()
  await expect(doctor.page.getByText(SECRET)).toBeVisible()
  await doctor.page.getByLabel('Message to the student').fill('Come to the MC; the night nurse will meet you.')
  await doctor.page.getByRole('button', { name: 'Accept' }).click()
  await expect(doctor.page.getByText('Your reply')).toBeVisible()

  // Student sees the reply and a notification.
  await student.page.reload()
  await expect(student.page.getByText('Come to the MC; the night nurse will meet you.')).toBeVisible()
  await student.page.goto('/student/notifications')
  await expect(student.page.getByRole('button', { name: /^New\s*Appointment accepted/ })).toBeVisible()

  for (const ctx of [student, warden, gate, doctor]) await ctx.context.close()
})

test('a doctor changes their weekly schedule and students see it', async ({ browser }) => {
  const doctor = await asUser(browser, 'dr.amna', '/doctor/availability')
  await doctor.page.getByRole('button', { name: 'Add a Saturday slot' }).click()
  await doctor.page.getByRole('button', { name: 'Save schedule' }).click()
  await expect(doctor.page.getByText(/Schedule saved/)).toBeVisible()

  const student = await asUser(browser, 'student.iqra', '/student/doctors')
  const card = student.page.getByRole('article', { name: /Amna/ })
  await expect(card.getByText('Sat')).toBeVisible()
  for (const ctx of [doctor, student]) await ctx.context.close()
})
