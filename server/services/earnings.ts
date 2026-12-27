import { toDay } from '../../shared/dates.ts'
import type { Earning } from '../../shared/types.ts'
import { db } from '../db.ts'
import { MATERIALS_PRICE } from './materials.ts'
import { AGREED_PRICE } from './priceChanges.ts'

/**
 * One line per finished job. The browser groups them by month or year.
 * The handyman's own number comes first. If nobody wrote one, the agreed price is used.
 * Materials the handyman paid for are not earnings, so they are taken off.
 */
export function listEarnings(handymanId: number): Earning[] {
  const rows = db
    .prepare(
      `SELECT j.id AS jobId, j.title, j.closed_at AS closedAt, 
              MAX(COALESCE(j.received_price, j.final_price, ${AGREED_PRICE}) - ${MATERIALS_PRICE}, 0) AS amount
       FROM jobs j JOIN offers o ON o.id = j.accepted_offer_id
       WHERE o.handyman_id = ? AND j.status = 'completed'
       ORDER BY j.closed_at DESC`,
    )
    .all(handymanId) as (Omit<Earning, 'day'> & { closedAt: string })[]
  return rows.map(({ closedAt, ...job }) => ({ ...job, day: toDay(closedAt) }))
}
