import { AUTO_COMPLETE_DAYS, REVIEW_WINDOW_DAYS, type Category, type City, type ProblemReason } from '../../shared/constants.ts'
import type { Contact, CurrentUser, JobDetail, JobStatus, JobSummary, Offer, PaymentState } from '../../shared/types.ts'
import { db, timestamp } from '../db.ts'
import { HttpError } from '../errors.ts'
import { findAddress } from './addresses.ts'
import { isFree } from './calendar.ts'
import { listDayChanges } from './dayChanges.ts'
import { distanceKm } from './distance.ts'
import { getGuarantee, hasOpenClaim } from './guarantee.ts'
import { listMaterials } from './materials.ts'
import { listPhotos } from './photos.ts'
import { getPaymentRecord, PAYMENT_STATE } from './payments.ts'
import { getAgreedPrice, listPriceChanges } from './priceChanges.ts'
import { canContest, getCancelledBy, hasCancelled } from './reliability.ts'
import { getReputation } from './reputation.ts'

export type JobRow = {
  id: number
  customerId: number
  invitedHandymanId: number | null
  category: Category
  task: string | null
  title: string
  description: string
  city: City
  addressId: number
  urgentBonus: number | null
  status: JobStatus
  acceptedOfferId: number | null
  finalPrice: number | null
  receivedPrice: number | null
  paymentState: PaymentState
  problemReason: ProblemReason | null
  /** SQLite has no booleans: 1 means yes. */
  isContested: number
  createdAt: string
  finishedAt: string | null
  closedAt: string | null
  /** The handyman whose offer was accepted. */
  handymanId: number | null
  offerCount: number
}

const SELECT_JOB = `
  SELECT j.id, j.customer_id AS customerId, j.invited_handyman_id AS invitedHandymanId, j.category, j.task,
         j.title, j.description, j.city, j.status,
         j.address_id AS addressId, j.urgent_bonus AS urgentBonus,
         j.accepted_offer_id AS acceptedOfferId, j.final_price AS finalPrice,
         j.received_price AS receivedPrice, ${PAYMENT_STATE} AS paymentState,
         j.problem_reason AS problemReason, j.is_contested AS isContested, j.created_at AS createdAt, j.finished_at AS finishedAt,
         j.closed_at AS closedAt, accepted.handyman_id AS handymanId,
         (SELECT COUNT(*) FROM offers c WHERE c.job_id = j.id) AS offerCount
  FROM jobs j LEFT JOIN offers accepted ON accepted.id = j.accepted_offer_id`

export function findJob(id: number): JobRow {
  const job = db.prepare(`${SELECT_JOB} WHERE j.id = ?`).get(id) as JobRow | undefined
  if (!job) throw new HttpError(404, 'This job does not exist')
  return job
}

export function listOpenJobs(category: Category | null, city: City | null, user: CurrentUser): JobSummary[] {
  const rows = db
    .prepare(
      `${SELECT_JOB}
       WHERE j.status = 'open' AND (? IS NULL OR j.category = ?) AND (? IS NULL OR j.city = ?)
       ORDER BY j.id DESC LIMIT 100`,
    )
    .all(category, category, city, city) as JobRow[]

  // Direct requests come first, then urgent jobs, then the closest ones.
  const isUrgent = (job: JobSummary) => Number(job.urgentBonus !== null)
  return rows
    .map((job) => toSummary(job, user))
    .sort(
      (a, b) =>
        Number(b.invitedYou) - Number(a.invitedYou) ||
        isUrgent(b) - isUrgent(a) ||
        (a.distanceKm ?? 0) - (b.distanceKm ?? 0),
    )
}

export function listMyJobs(user: CurrentUser): JobSummary[] {
  const rows = db
    .prepare(
      `${SELECT_JOB}
       WHERE j.customer_id = ? OR (j.invited_handyman_id = ? AND j.status = 'open')
          OR j.id IN (SELECT job_id FROM offers WHERE handyman_id = ?)
       ORDER BY j.id DESC`,
    )
    .all(user.id, user.id, user.id) as JobRow[]
  return rows.map((job) => toSummary(job, user))
}

function toSummary(job: JobRow, user: CurrentUser): JobSummary {
  return {
    id: job.id,
    title: job.title,
    description: job.description,
    category: job.category,
    task: job.task,
    city: job.city,
    status: job.status,
    createdAt: job.createdAt,
    offerCount: job.offerCount,
    distanceKm: distanceKm(user.city, job.city),
    urgentBonus: job.urgentBonus,
    hasCustomerWarning: getPaymentRecord(job.customerId).hasPattern,
    paymentState: job.status === 'completed' && isParticipant(job, user) ? job.paymentState : null,
    cancelledBy: user.id === job.customerId ? getCancelledBy(job) : null,
    invitedYou: job.invitedHandymanId === user.id,
    photoId: canSeePhotos(job, user) ? (listPhotos({ jobId: job.id })[0]?.id ?? null) : null,
  }
}

export function getJobDetail(job: JobRow, user: CurrentUser): JobDetail {
  const isCustomer = user.id === job.customerId
  const allOffers = listOffers(job.id)
  const ownOffer = allOffers.filter((offer) => offer.handymanId === user.id)

  // Open jobs are for handymen. Once taken, a job is private to those involved.
  const canSeeOpenJob = job.status === 'open' && user.role === 'handyman'
  if (!isCustomer && !canSeeOpenJob && ownOffer.length === 0) {
    throw new HttpError(403, 'You cannot see this job')
  }

  const customer = db.prepare('SELECT name FROM users WHERE id = ?').get(job.customerId)
  const reviewAuthors = getReviewAuthors(job.id)
  const youReviewed = reviewAuthors.includes(user.id)

  return {
    ...toSummary(job, user),
    customer: { id: job.customerId, name: String(customer?.name), reputation: getReputation(job.customerId) },
    offers: isCustomer ? allOffers : ownOffer,
    acceptedOfferId: job.acceptedOfferId,
    youCancelled: hasCancelled(job.id, user.id),
    contact: getContact(job, user),
    address: canSeeAddress(job, user) ? findAddress(job.addressId) : null,
    finishedAt: job.finishedAt,
    agreedPrice: isParticipant(job, user) ? getAgreedPrice(job.id) : null,
    guarantee: isParticipant(job, user) ? getGuarantee(job, user) : null,
    priceChanges: isParticipant(job, user) ? listPriceChanges(job.id) : [],
    photos: canSeePhotos(job, user) ? listPhotos({ jobId: job.id }) : [],
    finalPrice: isParticipant(job, user) ? job.finalPrice : null,
    receivedPrice: isParticipant(job, user) ? job.receivedPrice : null,
    canAnswerPayment: canAnswerPayment(job, user),
    problemReason: isParticipant(job, user) ? job.problemReason : null,
    isContested: isParticipant(job, user) && job.isContested === 1,
    canContest: canContest(job, user.id),
    dayChanges: isParticipant(job, user) ? listDayChanges(job.id) : [],
    canReview: isParticipant(job, user) && isReviewWindowOpen(job) && !youReviewed,
    youReviewed,
    reviewsPublished: areReviewsPublished(job),
  }
}

/** The handyman has as long to answer as both sides have to write a review. */
export function canAnswerPayment(job: JobRow, user: CurrentUser) {
  const isUnanswered = job.paymentState === 'waiting' || job.paymentState === 'unknown'
  return user.id === job.handymanId && job.status === 'completed' && isUnanswered && isReviewWindowOpen(job)
}

/** The handyman needs the address for the work and for a guarantee repair, not before or after. */
function canSeeAddress(job: JobRow, user: CurrentUser) {
  return user.id === job.customerId || (user.id === job.handymanId && (job.status === 'in_progress' || hasOpenClaim(job.id)))
}

function getReviewAuthors(jobId: number) {
  return db
    .prepare('SELECT author_id AS id FROM reviews WHERE job_id = ?')
    .all(jobId)
    .map((review) => Number(review.id))
}

function areReviewsPublished(job: JobRow) {
  const isClosed = job.status === 'completed' || job.status === 'problem'
  const authors = getReviewAuthors(job.id)
  return isClosed && (authors.length === 2 || (authors.length === 1 && !isReviewWindowOpen(job)))
}

/** For handymen while the job is open, public once its reviews are. */
export function canSeePhotos(job: JobRow, user: CurrentUser | null) {
  const isOwner = user?.id === job.customerId
  const isOpenToHandyman = job.status === 'open' && user?.role === 'handyman'
  return isOwner || isOpenToHandyman || isParticipant(job, user) || areReviewsPublished(job)
}

function listOffers(jobId: number): Offer[] {
  const rows = db
    .prepare(
      `SELECT o.id, o.handyman_id AS handymanId, u.name AS handymanName, o.price, o.message,
              o.start_date AS startDate, o.days,
              o.guarantee_months AS guaranteeMonths, o.created_at AS createdAt
       FROM offers o JOIN users u ON u.id = o.handyman_id WHERE o.job_id = ? ORDER BY o.id`,
    )
    .all(jobId) as Omit<Offer, 'reputation' | 'isStillFree' | 'materials'>[]
  return rows.map((offer) => ({
    ...offer,
    materials: listMaterials(offer.id),
    isStillFree: isFree(offer.handymanId, offer.startDate, offer.days),
    reputation: getReputation(offer.handymanId),
  }))
}

function getContact(job: JobRow, user: CurrentUser | null): Contact | null {
  if (!isParticipant(job, user)) return null
  const otherId = user?.id === job.customerId ? job.handymanId : job.customerId
  return db.prepare('SELECT id, name, phone FROM users WHERE id = ?').get(otherId) as Contact
}

/** True for the customer and the chosen handyman, once an offer is accepted. */
export function isParticipant(job: JobRow, user: CurrentUser | null) {
  return user !== null && job.handymanId !== null && [job.customerId, job.handymanId].includes(user.id)
}

export function isReviewWindowOpen(job: JobRow) {
  const isClosed = job.status === 'completed' || job.status === 'problem'
  return isClosed && job.closedAt !== null && job.closedAt > timestamp(-REVIEW_WINDOW_DAYS)
}

/**
 * If the customer never responds after the handyman finishes, the job closes
 * by itself. Otherwise a customer could block an honest handyman's reviews.
 */
export function completeForgottenJobs() {
  db.prepare(
    `UPDATE jobs SET status = 'completed', closed_at = ?
     WHERE status = 'in_progress' AND finished_at <= ?`,
  ).run(timestamp(), timestamp(-AUTO_COMPLETE_DAYS))
}
