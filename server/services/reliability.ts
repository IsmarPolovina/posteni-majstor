// Did the handyman come on the agreed day? Both sides agree on it when the
// customer accepts an offer, so breaking it is visible on the profile.
import { CUSTOMER_NO_SHOW } from '../../shared/constants.ts'
import { today } from '../../shared/dates.ts'
import type { Reliability } from '../../shared/types.ts'
import { db, timestamp } from '../db.ts'
import { HttpError } from '../errors.ts'
import { isReviewWindowOpen, type JobRow } from './jobs.ts'
import { deleteOffer } from './offers.ts'

export function getStartDate(job: JobRow) {
  return String(db.prepare('SELECT start_date AS day FROM offers WHERE id = ?').get(job.acceptedOfferId)?.day)
}

/**
 * The handyman cancels and the job opens again with all other offers. After the
 * agreed day this is not possible, so nobody can hide a no-show by cancelling.
 * Call it inside a transaction.
 */
export function cancelByHandyman(job: JobRow, reason: string) {
  const startDate = getStartDate(job)
  if (job.status !== 'in_progress' || job.finishedAt) throw new HttpError(409, 'This job is not in progress')
  if (today() > startDate) throw new HttpError(409, 'The agreed day has passed, so only the customer can close this job')

  db.prepare(
    'INSERT INTO cancellations (job_id, handyman_id, reason, is_late, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(job.id, job.handymanId, reason, Number(today() === startDate), timestamp())
  db.prepare(
    `UPDATE jobs SET status = 'open', accepted_offer_id = NULL,
       invited_handyman_id = NULLIF(invited_handyman_id, ?) WHERE id = ?`,
  ).run(job.handymanId, job.id)
  db.prepare('DELETE FROM price_changes WHERE job_id = ?').run(job.id)
  db.prepare('DELETE FROM day_changes WHERE job_id = ?').run(job.id)
  db.prepare(`DELETE FROM photos WHERE job_id = ? AND kind = 'after'`).run(job.id)
  deleteOffer(job.id, job.handymanId!)
}

export function hasCancelled(jobId: number, handymanId: number) {
  return Boolean(db.prepare('SELECT 1 FROM cancellations WHERE job_id = ? AND handyman_id = ?').get(jobId, handymanId))
}

/** The name of the last handyman who cancelled, while the job looks for a new one. */
export function getCancelledBy(job: JobRow) {
  if (job.status !== 'open') return null
  const row = db
    .prepare(
      `SELECT u.name FROM cancellations c JOIN users u ON u.id = c.handyman_id
       WHERE c.job_id = ? ORDER BY c.id DESC LIMIT 1`,
    )
    .get(job.id)
  return row ? String(row.name) : null
}

export function checkNoShow(job: JobRow) {
  const startDate = getStartDate(job)
  if (today() < startDate) throw new HttpError(409, `You agreed on ${startDate}. You can report a no-show from that day on.`)
}

/** The person a no-show report is about, or null for other problems. */
export function getAccusedId(job: JobRow) {
  if (job.problemReason === 'no_show') return job.handymanId
  return job.problemReason === CUSTOMER_NO_SHOW ? job.customerId : null
}

export function canContest(job: JobRow, userId: number) {
  return getAccusedId(job) === userId && !job.isContested && isReviewWindowOpen(job)
}

/** Works for both roles, because customers can also miss the agreed day. */
export function getReliability(userId: number): Reliability {
  const reports = db
    .prepare(
      `SELECT COALESCE(SUM(NOT j.is_contested), 0) AS noShows, COALESCE(SUM(j.is_contested), 0) AS contestedNoShows
       FROM jobs j JOIN offers o ON o.id = j.accepted_offer_id
       WHERE (o.handyman_id = ? AND j.problem_reason = 'no_show')
          OR (j.customer_id = ? AND j.problem_reason = ?)`,
    )
    .get(userId, userId, CUSTOMER_NO_SHOW)
  const cancellations = db
    .prepare('SELECT COUNT(*) AS cancelled, COALESCE(SUM(is_late), 0) AS cancelledLate FROM cancellations WHERE handyman_id = ?')
    .get(userId)
  return { ...reports, ...cancellations } as Reliability
}

/** Posts a failed job again, with the same address and photos. */
export function repostJob(job: JobRow) {
  if (job.status !== 'problem' && job.status !== 'cancelled') throw new HttpError(409, 'Only a failed job can be posted again')
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO jobs (customer_id, category, task, title, description, city, address_id, urgent_bonus, created_at)
       SELECT customer_id, category, task, title, description, city, address_id, urgent_bonus, ? FROM jobs WHERE id = ?`,
    )
    .run(timestamp(), job.id)
  db.prepare(
    `INSERT INTO photos (job_id, kind, image, created_at)
     SELECT ?, kind, image, ? FROM photos WHERE job_id = ? AND kind = 'before'`,
  ).run(lastInsertRowid, timestamp(), job.id)
  db.prepare('UPDATE building_issues SET job_id = ? WHERE job_id = ?').run(lastInsertRowid, job.id)
  return Number(lastInsertRowid)
}
