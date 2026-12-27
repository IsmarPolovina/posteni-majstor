import { Router } from 'express'
import { PRICE_TOLERANCE } from '../../shared/constants.ts'
import type { Stats } from '../../shared/types.ts'
import { db } from '../db.ts'
import { IS_PAYMENT_SETTLED } from '../services/payments.ts'
import { AGREED_PRICE } from '../services/priceChanges.ts'

export const statsRoutes = Router()

statsRoutes.get('/', (_req, res) => {
  const row = db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM users WHERE role = 'handyman') AS handymen,
              COALESCE(SUM(j.status = 'completed'), 0) AS completedJobs,
              COALESCE(SUM(CASE WHEN ${IS_PAYMENT_SETTLED} AND j.final_price > ${AGREED_PRICE} * ?
                                THEN j.final_price - ${AGREED_PRICE} END), 0) AS overchargedKm
       FROM jobs j JOIN offers o ON o.id = j.accepted_offer_id`,
    )
    .get(PRICE_TOLERANCE)
  res.json(row as Stats)
})
