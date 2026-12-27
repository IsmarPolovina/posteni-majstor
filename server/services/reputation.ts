import { CUSTOMER_NO_SHOW, PRICE_TOLERANCE, REVIEW_WINDOW_DAYS, type ProblemReason } from '../../shared/constants.ts'
import type { Reputation, Review } from '../../shared/types.ts'
import { db, timestamp } from '../db.ts'
import { getGuaranteeRecord } from './guarantee.ts'
import { listPhotos } from './photos.ts'
import { getPaymentRecord, IS_PAYMENT_SETTLED, PAYMENT_STATE } from './payments.ts'
import { AGREED_PRICE, QUOTED_PRICE } from './priceChanges.ts'
import { getReliability } from './reliability.ts'
import { weighReview, weightedScore } from '../../shared/trust.ts'

type ReviewRow = Omit<Review, 'weight' | 'weightReasons' | 'photos' | 'isContested'> & {
  isContested: number
  sharedDevice: number
  earlierReviews: number
  peopleReviewed: number
}

type JobResult = {
  problemReason: ProblemReason | null
  status: string
  finalPrice: number | null
  isSettled: number
  quotedPrice: number
  agreedPrice: number
}

/**
 * Reviews about a user that are public. A review stays hidden until the other
 * side has written theirs too, or until the review window has closed.
 */
export function getPublishedReviews(userId: number): Review[] {
  const rows = db
    .prepare(
      `SELECT r.id, r.job_id AS jobId, j.title AS jobTitle, j.category, a.name AS authorName,
              r.rating, r.comment, r.created_at AS createdAt, ${QUOTED_PRICE} AS quotedPrice,
              ${AGREED_PRICE} AS agreedPrice, j.final_price AS finalPrice,
              j.received_price AS receivedPrice, ${PAYMENT_STATE} AS paymentState, j.problem_reason AS problemReason,
              j.is_contested AS isContested, p.text AS reply,
              EXISTS (SELECT 1 FROM devices x JOIN devices y ON x.device_id = y.device_id
                      WHERE x.user_id = r.author_id AND y.user_id = r.subject_id) AS sharedDevice,
              (SELECT COUNT(*) FROM reviews e WHERE e.author_id = r.author_id
                 AND e.subject_id = r.subject_id AND e.id < r.id) AS earlierReviews,
              (SELECT COUNT(DISTINCT d.subject_id) FROM reviews d
                 WHERE d.author_id = r.author_id
                   -- A second account in the same browser is not another person.
                   AND NOT EXISTS (SELECT 1 FROM devices x JOIN devices y ON x.device_id = y.device_id
                                   WHERE x.user_id = d.author_id AND y.user_id = d.subject_id)) AS peopleReviewed
       FROM reviews r
       JOIN jobs j ON j.id = r.job_id
       JOIN offers o ON o.id = j.accepted_offer_id
       JOIN users a ON a.id = r.author_id
       LEFT JOIN review_replies p ON p.review_id = r.id
       WHERE r.subject_id = ?
         AND (j.closed_at <= ? OR (SELECT COUNT(*) FROM reviews b WHERE b.job_id = r.job_id) = 2)
       ORDER BY r.id DESC`,
    )
    .all(userId, timestamp(-REVIEW_WINDOW_DAYS)) as ReviewRow[]

  return rows.map(({ sharedDevice, earlierReviews, peopleReviewed, ...review }) => {
    const { weight, reasons } = weighReview({ sharedDevice: sharedDevice === 1, earlierReviews, peopleReviewed })
    return { ...review, isContested: review.isContested === 1, weight, weightReasons: reasons, photos: listPhotos({ jobId: review.jobId }) }
  })
}

const isNoShow = ({ problemReason }: JobResult) => problemReason === 'no_show' || problemReason === CUSTOMER_NO_SHOW

/**
 * Customers are reviewed too, so they also get a score. Job results and price
 * honesty only count for the handyman: an overcharged customer did nothing wrong.
 */
export function getReputation(userId: number, reviews = getPublishedReviews(userId)): Reputation {
  const jobs = db
    .prepare(
      `SELECT j.status, j.problem_reason AS problemReason, j.final_price AS finalPrice, ${IS_PAYMENT_SETTLED} AS isSettled, ${QUOTED_PRICE} AS quotedPrice,
              ${AGREED_PRICE} AS agreedPrice
       FROM jobs j JOIN offers o ON o.id = j.accepted_offer_id
       WHERE o.handyman_id = ? AND j.status IN ('completed', 'problem')`,
    )
    .all(userId) as JobResult[]

  const completed = jobs.filter((job) => job.status === 'completed')
  const paid = jobs.filter((job) => job.isSettled === 1)
  const honest = paid.filter((job) => job.finalPrice! <= job.agreedPrice * PRICE_TOLERANCE)

  return {
    score: weightedScore(reviews),
    reviewCount: reviews.length,
    completedJobs: completed.length,
    problemJobs: jobs.filter((job) => job.status === 'problem' && !isNoShow(job)).length,
    raisedPriceJobs: jobs.filter((job) => job.agreedPrice > job.quotedPrice).length,
    priceHonesty: paid.length > 0 ? Math.round((honest.length / paid.length) * 100) : null,
    payments: getPaymentRecord(userId),
    reliability: getReliability(userId),
    guarantee: getGuaranteeRecord(userId),
  }
}
