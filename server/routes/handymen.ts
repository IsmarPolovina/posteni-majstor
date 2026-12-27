import { Router } from 'express'
import { CATEGORIES, CITY_NAMES } from '../../shared/constants.ts'
import type { HandymanProfile, HandymanSummary } from '../../shared/types.ts'
import { getUser } from '../auth.ts'
import { HttpError } from '../errors.ts'
import { listBusyDays } from '../services/calendar.ts'
import { findHandyman, listHandymen } from '../services/handymen.ts'
import { getPublishedReviews } from '../services/reputation.ts'
import { listWork } from '../services/work.ts'
import { readId, readOptionalChoice } from '../validate.ts'

export const handymanRoutes = Router()

// Handymen look for jobs, not for each other.
handymanRoutes.get('/', (req, res) => {
  const user = getUser(req)
  if (user?.role === 'handyman') throw new HttpError(403, 'Only customers can search for a handyman')

  const category = readOptionalChoice(req.query.category, CATEGORIES, 'service')
  const near = readOptionalChoice(req.query.near, CITY_NAMES, 'city') ?? user?.city ?? null
  const sort = readOptionalChoice(req.query.sort, ['score', 'distance', 'soonest'], 'sorting') ?? 'score'

  const byScore = (a: HandymanSummary, b: HandymanSummary) => (b.reputation.score ?? 0) - (a.reputation.score ?? 0)
  const byDistance = (a: HandymanSummary, b: HandymanSummary) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0)
  const byFreeDay = (a: HandymanSummary, b: HandymanSummary) => a.nextFreeDay.localeCompare(b.nextFreeDay)
  const orders = { score: [byScore, byDistance], distance: [byDistance, byScore], soonest: [byFreeDay, byScore] }
  const [first, second] = orders[sort]
  res.json(listHandymen(category, user, near).sort((a, b) => first(a, b) || second(a, b)))
})

handymanRoutes.get('/:id', (req, res) => {
  const user = getUser(req)
  const handyman = findHandyman(readId(req.params.id), user)
  if (!handyman) throw new HttpError(404, 'This handyman does not exist')
  if (user?.role === 'handyman' && user.id !== handyman.id) {
    throw new HttpError(403, 'You can only open your own profile')
  }

  const reviews = getPublishedReviews(handyman.id)
  const profile: HandymanProfile = {
    ...handyman,
    reviews,
    busyDays: listBusyDays(handyman.id),
    work: listWork(handyman.id, reviews),
  }
  res.json(profile)
})
