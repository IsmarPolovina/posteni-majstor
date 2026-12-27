import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hasDisputePattern, weighReview, weightedScore } from '../../shared/trust.ts'

const normal = { sharedDevice: false, earlierReviews: 0, peopleReviewed: 3 }

test('a normal review counts fully', () => {
  assert.deepEqual(weighReview(normal), { weight: 1, reasons: [] })
})

test('a review from the same device counts for nothing', () => {
  assert.equal(weighReview({ ...normal, sharedDevice: true }).weight, 0)
})

test('repeat reviews from the same person count less each time', () => {
  assert.equal(weighReview({ ...normal, earlierReviews: 1 }).weight, 1 / 2)
  assert.equal(weighReview({ ...normal, earlierReviews: 2 }).weight, 1 / 3)
})

test('an author with only one contact counts half', () => {
  assert.equal(weighReview({ ...normal, peopleReviewed: 1 }).weight, 0.5)
})

test('one perfect review does not beat a long good record', () => {
  const newcomer = weightedScore([{ rating: 5, weight: 1 }])!
  const veteran = weightedScore(Array.from({ length: 20 }, (_, i) => ({ rating: i % 4 ? 5 : 4, weight: 1 })))!
  assert.ok(veteran > newcomer)
})

test('no counted reviews means no score', () => {
  assert.equal(weightedScore([]), null)
  assert.equal(weightedScore([{ rating: 5, weight: 0 }]), null)
})

test('only disputes with several people in many jobs are a pattern', () => {
  assert.equal(hasDisputePattern({ total: 5, disputed: 5, disputedPeople: 1 }), false, 'one angry person')
  assert.equal(hasDisputePattern({ total: 100, disputed: 3, disputedPeople: 3 }), false, 'rare in a long career')
  assert.equal(hasDisputePattern({ total: 6, disputed: 3, disputedPeople: 3 }), true)
  assert.equal(hasDisputePattern({ total: 0, disputed: 0, disputedPeople: 0 }), false)
})
