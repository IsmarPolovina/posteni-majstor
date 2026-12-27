// A handyman may not simply ask for more money at the door. A new price needs
// a written reason and only counts when the customer approves it in the app.
import type { PriceChange } from '../../shared/types.ts'
import { db, timestamp } from '../db.ts'
import { HttpError } from '../errors.ts'
import { MATERIALS_PRICE } from './materials.ts'

/** SQL for the price of the work: last approved change, or the offer. */
const WORK_PRICE = `COALESCE(
  (SELECT c.new_price FROM price_changes c
   WHERE c.job_id = j.id AND c.status = 'approved' ORDER BY c.id DESC LIMIT 1),
  o.price)`

/** SQL for what the customer owes: the work and the materials the handyman buys. */
export const AGREED_PRICE = `(${WORK_PRICE} + ${MATERIALS_PRICE})`

/** SQL for the first offer, before any change was approved. */
export const QUOTED_PRICE = `(o.price + ${MATERIALS_PRICE})`

function getPrice(jobId: number, sql: string) {
  const row = db
    .prepare(`SELECT ${sql} AS price FROM jobs j JOIN offers o ON o.id = j.accepted_offer_id WHERE j.id = ?`)
    .get(jobId)
  return row ? Number(row.price) : null
}

export function getAgreedPrice(jobId: number) {
  return getPrice(jobId, AGREED_PRICE)
}

export function listPriceChanges(jobId: number): PriceChange[] {
  return db
    .prepare(
      `SELECT id, new_price AS newPrice, reason, status, created_at AS createdAt
       FROM price_changes WHERE job_id = ? ORDER BY id`,
    )
    .all(jobId) as PriceChange[]
}

export function requestPriceChange(jobId: number, newPrice: number, reason: string) {
  const isWaiting = listPriceChanges(jobId).some((change) => change.status === 'pending')
  if (isWaiting) throw new HttpError(409, 'The customer has not answered your last request yet')
  if (newPrice === getPrice(jobId, WORK_PRICE)) throw new HttpError(400, 'This is already the agreed price')
  db.prepare(
    `INSERT INTO price_changes (job_id, new_price, reason, status, created_at) VALUES (?, ?, ?, 'pending', ?)`,
  ).run(jobId, newPrice, reason, timestamp())
}

export function answerPriceChange(jobId: number, isApproved: boolean) {
  const { changes } = db
    .prepare(`UPDATE price_changes SET status = ? WHERE job_id = ? AND status = 'pending'`)
    .run(isApproved ? 'approved' : 'declined', jobId)
  if (changes === 0) throw new HttpError(409, 'There is no price request to answer')
}
