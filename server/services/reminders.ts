// Work that comes back every year, like cleaning the AC before summer. As with
// the waiting list, "is it due?" is answered when the customer looks.
import type { Category, RepeatMonths } from '../../shared/constants.ts'
import { REMINDER_DAYS_BEFORE } from '../../shared/constants.ts'
import { addDays, addMonths, today } from '../../shared/dates.ts'
import type { Reminder } from '../../shared/types.ts'
import { db } from '../db.ts'
import { HttpError } from '../errors.ts'

type NewReminder = { title: string; category: Category; dueDay: string; months: RepeatMonths; handymanId: number | null }

export function listReminders(customerId: number): Reminder[] {
  const rows = db
    .prepare(
      `SELECT r.id, r.title, r.category, r.due_day AS dueDay, r.months, r.handyman_id AS handymanId, u.name AS handymanName
       FROM reminders r LEFT JOIN users u ON u.id = r.handyman_id WHERE r.customer_id = ? ORDER BY r.due_day`,
    )
    .all(customerId) as Omit<Reminder, 'isDue'>[]
  return rows.map((row) => ({ ...row, isDue: row.dueDay <= addDays(today(), REMINDER_DAYS_BEFORE) }))
}

export function addReminder(customerId: number, { title, category, dueDay, months, handymanId }: NewReminder) {
  if (handymanId && !db.prepare(`SELECT 1 FROM users WHERE id = ? AND role = 'handyman'`).get(handymanId)) {
    throw new HttpError(400, 'This handyman does not exist')
  }
  db.prepare(
    'INSERT INTO reminders (customer_id, handyman_id, category, title, due_day, months) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(customerId, handymanId, category, title, dueDay, months)
}

export function findReminder(customerId: number, id: number) {
  const reminder = listReminders(customerId).find((item) => item.id === id)
  if (!reminder) throw new HttpError(404, 'This reminder does not exist')
  return reminder
}

/** Moves the reminder to its next date in the future. */
export function finishReminder(customerId: number, id: number) {
  const { dueDay, months } = findReminder(customerId, id)
  let next = addMonths(dueDay, months)
  while (next <= today()) next = addMonths(next, months)
  db.prepare('UPDATE reminders SET due_day = ? WHERE id = ?').run(next, id)
}

export function removeReminder(customerId: number, id: number) {
  db.prepare('DELETE FROM reminders WHERE id = ?').run(findReminder(customerId, id).id)
}
