import type { Category } from '../../shared/constants.ts'
import type { PriceGuide } from '../../shared/types.ts'
import { db } from '../db.ts'

const MIN_SAMPLES = 3

/**
 * The usual price for the work alone: the first quote of finished jobs, without
 * materials, extra for urgent work or later changes. Range and
 * average use the middle half of all jobs, so one extreme price changes little.
 */
export function getPriceGuide(category: Category, task: string | null): PriceGuide {
  // The exact task is a better comparison, if enough people had it done.
  return (task && findUsualPrice(category, task)) || findUsualPrice(category, null)
}

function findUsualPrice(category: Category, task: string | null): PriceGuide {
  const prices = db
    .prepare(
      `SELECT o.price - COALESCE(j.urgent_bonus, 0) AS price
       FROM jobs j JOIN offers o ON o.id = j.accepted_offer_id
       WHERE j.category = ? AND (? IS NULL OR j.task = ?) AND j.status = 'completed' ORDER BY price`,
    )
    .all(category, task, task)
    .map((row) => Number(row.price))

  // With too few jobs the numbers would be misleading and expose single deals.
  if (prices.length < MIN_SAMPLES) return null

  const last = prices.length - 1
  const usual = prices.slice(Math.floor(last * 0.25), Math.ceil(last * 0.75) + 1)
  const average = Math.round(usual.reduce((sum, price) => sum + price, 0) / usual.length)
  return { category, task, sampleSize: prices.length, low: usual[0], average, high: usual[usual.length - 1] }
}
