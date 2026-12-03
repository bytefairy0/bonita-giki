import { fitsSchedule, scheduleByDay, scheduleProblem } from './status'

const slots = [
  { day_of_week: 2, start_time: '14:00:00', end_time: '18:00:00' },
  { day_of_week: 0, start_time: '09:00:00', end_time: '13:00:00' },
]

it('groups slots by day, Monday first', () => {
  expect(scheduleByDay(slots).map((d) => d.name)).toEqual(['Monday', 'Wednesday'])
})

it('checks whether a time falls inside the schedule (end exclusive)', () => {
  const monday = new Date(2026, 11, 7, 10, 0) // Mon 7 Dec 2026
  expect(fitsSchedule(slots, monday)).toBe(true)
  expect(fitsSchedule(slots, new Date(2026, 11, 7, 13, 0))).toBe(false)
  expect(fitsSchedule(slots, new Date(2026, 11, 8, 10, 0))).toBe(false) // Tuesday
})

it('finds schedule problems', () => {
  expect(scheduleProblem([{ day_of_week: 1, start_time: '10:00', end_time: '09:00' }])).toMatch(/end after it starts/)
  expect(
    scheduleProblem([
      { day_of_week: 3, start_time: '09:00', end_time: '12:00' },
      { day_of_week: 3, start_time: '11:30', end_time: '13:00' },
    ]),
  ).toBe('Thursday has overlapping time slots.')
  expect(
    scheduleProblem([
      { day_of_week: 3, start_time: '09:00', end_time: '12:00' },
      { day_of_week: 3, start_time: '12:00', end_time: '13:00' },
    ]),
  ).toBeNull()
})
