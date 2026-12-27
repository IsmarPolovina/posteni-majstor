// The scoring rules. Pure functions without a database: the server uses them for
// real scores and the Trust page uses the same code for its simulator.

/** What we know about the person who wrote a review. */
export type ReviewEvidence = {
  /** Both accounts have been used from the same browser. */
  sharedDevice: boolean
  /** Earlier reviews by the same author about the same person. */
  earlierReviews: number
  /** How many different people the author has reviewed. */
  peopleReviewed: number
}

/** Decides how much a review counts and explains why. */
export function weighReview(evidence: ReviewEvidence) {
  if (evidence.sharedDevice) {
    return { weight: 0, reasons: ['Both accounts used the same device, so this does not count'] }
  }

  let weight = 1
  const reasons: string[] = []

  if (evidence.earlierReviews > 0) {
    weight /= evidence.earlierReviews + 1
    reasons.push('Repeat review from the same person')
  }
  if (evidence.peopleReviewed < 2) {
    weight /= 2
    reasons.push('Reviewer has only ever reviewed this one person')
  }
  return { weight, reasons }
}

const STARTING_SCORE = 3
const STARTING_WEIGHT = 2

/**
 * Bayesian average: everybody starts with two imaginary 3-star reviews.
 * One perfect review therefore cannot beat a long record of good work.
 */
export function weightedScore(reviews: { rating: number; weight: number }[]): number | null {
  const totalWeight = reviews.reduce((sum, review) => sum + review.weight, 0)
  if (totalWeight === 0) return null
  const points = reviews.reduce((sum, review) => sum + review.rating * review.weight, 0)
  const score = (STARTING_SCORE * STARTING_WEIGHT + points) / (STARTING_WEIGHT + totalWeight)
  return Math.round(score * 10) / 10
}

const PATTERN_PEOPLE = 3
const PATTERN_SHARE = 0.2

/**
 * One dispute can happen to anybody, and one angry person can start several.
 * Disputes with many different people, in many of the jobs, are a warning.
 */
export function hasDisputePattern(record: { total: number; disputed: number; disputedPeople: number }) {
  return record.disputedPeople >= PATTERN_PEOPLE && record.disputed / record.total >= PATTERN_SHARE
}
