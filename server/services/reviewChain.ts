// Every review stores a fingerprint (SHA-256 hash) of its own content plus the
// fingerprint of the review before it. Changing or removing an old review
// breaks every link after it, so tampering is visible.
import { createHash } from 'node:crypto'
import type { IntegrityReport } from '../../shared/types.ts'
import { db, timestamp } from '../db.ts'

const FIRST_HASH = '0'.repeat(64)

type ReviewContent = {
  jobId: number
  authorId: number
  subjectId: number
  rating: number
  comment: string
}

type StoredReview = ReviewContent & { id: number; createdAt: string; prevHash: string; hash: string }

function hashReview(review: ReviewContent & { createdAt: string }, prevHash: string) {
  const content = JSON.stringify([
    prevHash,
    review.jobId,
    review.authorId,
    review.subjectId,
    review.rating,
    review.comment,
    review.createdAt,
  ])
  return createHash('sha256').update(content).digest('hex')
}

/** Adds a review to the end of the chain. Call it inside a transaction. */
export function appendReview(review: ReviewContent, createdAt = timestamp()) {
  const last = db.prepare('SELECT hash FROM reviews ORDER BY id DESC LIMIT 1').get()
  const prevHash = last ? String(last.hash) : FIRST_HASH
  db.prepare(
    `INSERT INTO reviews (job_id, author_id, subject_id, rating, comment, created_at, prev_hash, hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    review.jobId,
    review.authorId,
    review.subjectId,
    review.rating,
    review.comment,
    createdAt,
    prevHash,
    hashReview({ ...review, createdAt }, prevHash),
  )
}

/** Recalculates every fingerprint from the start and compares. */
export function verifyChain(): IntegrityReport {
  const reviews = db
    .prepare(
      `SELECT id, job_id AS jobId, author_id AS authorId, subject_id AS subjectId, rating, comment,
              created_at AS createdAt, prev_hash AS prevHash, hash
       FROM reviews ORDER BY id`,
    )
    .all() as StoredReview[]

  let expectedPrev = FIRST_HASH
  for (const review of reviews) {
    if (review.prevHash !== expectedPrev || review.hash !== hashReview(review, expectedPrev)) {
      return { valid: false, reviewCount: reviews.length, brokenAtReviewId: review.id, latestHash: expectedPrev }
    }
    expectedPrev = review.hash
  }
  return { valid: true, reviewCount: reviews.length, brokenAtReviewId: null, latestHash: expectedPrev }
}
