// Either side can suggest another day, but it only counts when the other one
// agrees. No-shows are always measured against the last day both accepted.
import { today } from '../../shared/dates.ts'
import type { DayChange, Role } from '../../shared/types.ts'
import { db, timestamp } from '../db.ts'
import { HttpError } from '../errors.ts'
import { isFree } from './calendar.ts'
import type { JobRow } from './jobs.ts'
import { getStartDate } from './reliability.ts'

export function listDayChanges(jobId: number): DayChange[] {
  return db
    .prepare(
      `SELECT id, proposed_by AS proposedBy, old_day AS oldDay, new_day AS newDay, status
       FROM day_changes WHERE job_id = ? ORDER BY id`,
    )
    .all(jobId) as DayChange[]
}

function checkIsFree(job: JobRow, day: string) {
  const offer = db.prepare('SELECT days FROM offers WHERE id = ?').get(job.acceptedOfferId)
  if (day < today() || !isFree(job.handymanId!, day, Number(offer?.days), job.id)) {
    throw new HttpError(409, 'The handyman is not free on this day')
  }
}

function checkInProgress(job: JobRow) {
  if (job.status !== 'in_progress' || job.finishedAt) throw new HttpError(409, 'This job is not in progress')
}

/** A new suggestion replaces the old one from the same person. Call it inside a transaction. */
export function suggestDay(job: JobRow, role: Role, newDay: string) {
  checkInProgress(job)
  const oldDay = getStartDate(job)
  if (newDay === oldDay) throw new HttpError(400, 'This is already the agreed day')
  const pending = listDayChanges(job.id).find(({ status }) => status === 'pending')
  if (pending && pending.proposedBy !== role) throw new HttpError(409, 'Answer the other suggestion first')
  checkIsFree(job, newDay)

  if (pending) db.prepare('DELETE FROM day_changes WHERE id = ?').run(pending.id)
  db.prepare(
    `INSERT INTO day_changes (job_id, proposed_by, old_day, new_day, status, created_at)
     VALUES (?, ?, ?, ?, 'pending', ?)`,
  ).run(job.id, role, oldDay, newDay, timestamp())
}

/** Call it inside a transaction. */
export function answerDay(job: JobRow, role: Role, isAccepted: boolean) {
  checkInProgress(job)
  const pending = listDayChanges(job.id).find(({ status }) => status === 'pending')
  if (!pending) throw new HttpError(409, 'There is no new day to answer')
  if (pending.proposedBy === role) throw new HttpError(403, 'The other side has to answer')
  if (isAccepted) {
    checkIsFree(job, pending.newDay)
    db.prepare('UPDATE offers SET start_date = ? WHERE id = ?').run(pending.newDay, job.acceptedOfferId)
  }
  db.prepare('UPDATE day_changes SET status = ? WHERE id = ?').run(isAccepted ? 'accepted' : 'declined', pending.id)
}
