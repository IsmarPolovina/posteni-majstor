// A handyman can promise to repair their own mistakes for free. The promise is
// part of the offer. Ignoring a request for 14 days is shown on the profile.
import { GUARANTEE_ANSWER_DAYS } from '../../shared/constants.ts'
import { addMonths, toDay, today } from '../../shared/dates.ts'
import type { CurrentUser, Guarantee, GuaranteeClaim, GuaranteeRecord } from '../../shared/types.ts'
import { db, timestamp } from '../db.ts'
import { HttpError } from '../errors.ts'
import type { JobRow } from './jobs.ts'

function listClaims(jobId: number): GuaranteeClaim[] {
  return db
    .prepare(
      `SELECT id, description, status, decline_reason AS declineReason, created_at AS createdAt
       FROM guarantee_claims WHERE job_id = ? ORDER BY id`,
    )
    .all(jobId) as GuaranteeClaim[]
}

export function hasOpenClaim(jobId: number) {
  return listClaims(jobId).some(({ status }) => status === 'open')
}

export function getGuarantee(job: JobRow, user: CurrentUser): Guarantee | null {
  if (job.status !== 'completed' || !job.closedAt) return null
  const months = Number(db.prepare('SELECT guarantee_months AS months FROM offers WHERE id = ?').get(job.acceptedOfferId)?.months)
  if (!months) return null
  const endsOn = addMonths(toDay(job.closedAt), months)
  const canClaim = user.id === job.customerId && today() <= endsOn && !hasOpenClaim(job.id)
  return { months, endsOn, canClaim, claims: listClaims(job.id) }
}

export function addClaim(job: JobRow, user: CurrentUser, description: string) {
  if (!getGuarantee(job, user)?.canClaim) throw new HttpError(409, 'There is no guarantee you can use for this job now')
  db.prepare('INSERT INTO guarantee_claims (job_id, description, created_at) VALUES (?, ?, ?)').run(job.id, description, timestamp())
}

/** Without a reason the claim is fixed. If it is not, the customer can ask again. */
export function closeClaim(jobId: number, declineReason: string | null) {
  const { changes } = db
    .prepare(`UPDATE guarantee_claims SET status = ?, decline_reason = ? WHERE job_id = ? AND status = 'open'`)
    .run(declineReason ? 'declined' : 'fixed', declineReason, jobId)
  if (changes === 0) throw new HttpError(409, 'There is no open guarantee request')
}

export function getGuaranteeRecord(handymanId: number): GuaranteeRecord {
  const jobs = db
    .prepare(
      `SELECT COUNT(*) AS count FROM jobs j JOIN offers o ON o.id = j.accepted_offer_id
       WHERE o.handyman_id = ? AND j.status = 'completed' AND o.guarantee_months > 0`,
    )
    .get(handymanId)
  const claims = db
    .prepare(
      `SELECT COALESCE(SUM(c.status = 'fixed'), 0) AS fixed, COALESCE(SUM(c.status = 'declined'), 0) AS declined,
              COALESCE(SUM(c.status = 'open' AND c.created_at <= ?), 0) AS ignored
       FROM guarantee_claims c JOIN jobs j ON j.id = c.job_id JOIN offers o ON o.id = j.accepted_offer_id
       WHERE o.handyman_id = ?`,
    )
    .get(timestamp(-GUARANTEE_ANSWER_DAYS), handymanId)
  return { jobs: Number(jobs?.count), ...claims } as GuaranteeRecord
}
