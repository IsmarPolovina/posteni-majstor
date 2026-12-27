// The customer says what they paid and the handyman says what they received.
// We cannot know who is right about cash, so a difference counts against nobody
// alone. Only a pattern with many different people becomes a public warning.
import { REVIEW_WINDOW_DAYS } from '../../shared/constants.ts'
import { hasDisputePattern } from '../../shared/trust.ts'
import type { PaymentRecord } from '../../shared/types.ts'
import { db } from '../db.ts'
import { HttpError } from '../errors.ts'
import type { JobRow } from './jobs.ts'

/**
 * SQL for the state of a payment (needs jobs as j). A handyman who does not
 * answer in time accepts what the customer wrote, so silence hides nothing.
 */
export const PAYMENT_STATE = `CASE
  WHEN j.payment_status IS NOT NULL THEN j.payment_status
  WHEN j.final_price IS NULL THEN 'unknown'
  WHEN j.closed_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-${REVIEW_WINDOW_DAYS} days') THEN 'unanswered'
  ELSE 'waiting' END`

/** SQL condition: both sides had their chance and the amount can be used. */
export const IS_PAYMENT_SETTLED = `${PAYMENT_STATE} IN ('confirmed', 'unanswered')`

function savePayment(jobId: number, finalPrice: number | null, receivedPrice: number, isConfirmed: boolean) {
  db.prepare('UPDATE jobs SET final_price = ?, received_price = ?, payment_status = ? WHERE id = ?').run(
    finalPrice,
    receivedPrice,
    isConfirmed ? 'confirmed' : 'disputed',
    jobId,
  )
}

/** If the customer never answered, we assume they claim the agreed price. */
export function answerPayment(job: JobRow, agreedPrice: number, receivedPrice: number, isLowerPriceAgreed: boolean) {
  const claimedPrice = job.finalPrice ?? agreedPrice
  const isEnough = receivedPrice >= agreedPrice || isLowerPriceAgreed
  savePayment(job.id, job.finalPrice, receivedPrice, receivedPrice === claimedPrice && isEnough)
}

/** Either side can end a dispute, for example after a typo or a late payment. */
export function settleDispute(job: JobRow, agreedPrice: number, isCustomer: boolean) {
  if (job.paymentState !== 'disputed') throw new HttpError(409, 'There is no payment dispute to settle')
  if (isCustomer) {
    // Agreeing that less was paid does not pay the rest, so that stays disputed.
    savePayment(job.id, job.receivedPrice, job.receivedPrice!, job.receivedPrice! >= agreedPrice)
  } else {
    const claimedPrice = job.finalPrice ?? agreedPrice
    savePayment(job.id, claimedPrice, claimedPrice, true)
  }
}

/** Works for both roles. Disputes between accounts on one device are ignored. */
export function getPaymentRecord(userId: number): PaymentRecord {
  const payments = db
    .prepare(
      `SELECT ${PAYMENT_STATE} AS state,
              CASE WHEN j.customer_id = ? THEN o.handyman_id ELSE j.customer_id END AS otherId
       FROM jobs j JOIN offers o ON o.id = j.accepted_offer_id
       WHERE j.status = 'completed' AND (j.customer_id = ? OR o.handyman_id = ?)
         AND NOT EXISTS (SELECT 1 FROM devices x JOIN devices y ON x.device_id = y.device_id
                         WHERE x.user_id = j.customer_id AND y.user_id = o.handyman_id)`,
    )
    .all(userId, userId, userId)
    .filter(({ state }) => state !== 'unknown' && state !== 'waiting')

  const disputes = payments.filter(({ state }) => state === 'disputed')
  const record = {
    total: payments.length,
    disputed: disputes.length,
    disputedPeople: new Set(disputes.map(({ otherId }) => otherId)).size,
  }
  return { ...record, hasPattern: hasDisputePattern(record) }
}
