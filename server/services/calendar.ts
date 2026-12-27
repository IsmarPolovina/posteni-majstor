// A handyman's calendar: booked jobs plus days they do not want to work.
import { addDays, listDays, today } from '../../shared/dates.ts'
import type { Booking } from '../../shared/types.ts'
import { db } from '../db.ts'

/** Accepted jobs that are not finished. Finishing early frees the other days. */
export function listBookings(handymanId: number): Booking[] {
  return db
    .prepare(
      `SELECT j.id AS jobId, j.title, j.city, o.start_date AS startDate, o.days
       FROM jobs j JOIN offers o ON o.id = j.accepted_offer_id
       WHERE o.handyman_id = ? AND j.status = 'in_progress' AND j.finished_at IS NULL
       ORDER BY o.start_date`,
    )
    .all(handymanId) as Booking[]
}

export function listDaysOff(handymanId: number): string[] {
  return db
    .prepare('SELECT day FROM days_off WHERE handyman_id = ? AND day >= ? ORDER BY day')
    .all(handymanId, today())
    .map((row) => String(row.day))
}

/** Days from today on when the handyman is not available, without saying why. */
export function listBusyDays(handymanId: number, ignoredJobId?: number): string[] {
  const bookings = listBookings(handymanId).filter(({ jobId }) => jobId !== ignoredJobId)
  const booked = bookings.flatMap(({ startDate, days }) => listDays(startDate, days))
  const busy = new Set([...booked, ...listDaysOff(handymanId)])
  return [...busy].filter((day) => day >= today()).sort()
}

export function findNextFreeDay(busyDays: string[]): string {
  let day = today()
  while (busyDays.includes(day)) day = addDays(day, 1)
  return day
}

/** movedJobId: this job is being moved, so its own days do not block it. */
export function isFree(handymanId: number, startDate: string, days: number, movedJobId?: number) {
  const busyDays = listBusyDays(handymanId, movedJobId)
  return startDate >= today() && listDays(startDate, days).every((day) => !busyDays.includes(day))
}

export function setDayOff(handymanId: number, day: string, isOff: boolean) {
  const sql = isOff
    ? 'INSERT OR IGNORE INTO days_off (handyman_id, day) VALUES (?, ?)'
    : 'DELETE FROM days_off WHERE handyman_id = ? AND day = ?'
  db.prepare(sql).run(handymanId, day)
}
