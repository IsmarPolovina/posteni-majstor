import { Router } from 'express'
import { CATEGORIES, TASKS } from '../../shared/constants.ts'
import { requireUser } from '../auth.ts'
import { db, timestamp } from '../db.ts'
import { HttpError } from '../errors.ts'
import { getPriceGuide } from '../services/prices.ts'
import { getPublishedReviews } from '../services/reputation.ts'
import { verifyChain } from '../services/reviewChain.ts'
import { asBody, readChoice, readId, readOptionalChoice, readText } from '../validate.ts'

export const reviewRoutes = Router()
export const priceRoutes = Router()

// Public on purpose: anyone can check that no review was changed.
reviewRoutes.get('/integrity', (_req, res) => {
  res.json(verifyChain())
})

// A reviewed person can answer once, but can never remove the review.
reviewRoutes.post('/:id/reply', (req, res) => {
  const user = requireUser(req)
  const reviewId = readId(req.params.id)
  const text = readText(asBody(req.body), 'text', 'Reply', 5, 500)

  const review = getPublishedReviews(user.id).find((item) => item.id === reviewId)
  if (!review) throw new HttpError(403, 'You can only reply to published reviews about you')
  if (review.reply) throw new HttpError(409, 'You already replied to this review')

  db.prepare('INSERT INTO review_replies (review_id, text, created_at) VALUES (?, ?, ?)').run(
    reviewId,
    text,
    timestamp(),
  )
  res.status(201).end()
})

priceRoutes.get('/', (req, res) => {
  const category = readChoice(req.query.category, CATEGORIES, 'service')
  res.json(getPriceGuide(category, readOptionalChoice(req.query.task, TASKS[category], 'task')))
})
