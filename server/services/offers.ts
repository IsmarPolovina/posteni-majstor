import { db } from '../db.ts'

/** Removes an offer with its materials. Call it inside a transaction. */
export function deleteOffer(jobId: number, handymanId: number) {
  db.prepare(
    'DELETE FROM materials WHERE offer_id IN (SELECT id FROM offers WHERE job_id = ? AND handyman_id = ?)',
  ).run(jobId, handymanId)
  db.prepare('DELETE FROM offers WHERE job_id = ? AND handyman_id = ?').run(jobId, handymanId)
}
