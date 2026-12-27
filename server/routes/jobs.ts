import { Router, type Request } from 'express'
import { CATEGORIES, CITY_NAMES, CUSTOMER_NO_SHOW, GUARANTEE_MONTHS, MAX_JOB_DAYS, MAX_URGENT_BONUS, PROBLEM_REASONS, TASKS, type ProblemReason } from '../../shared/constants.ts'
import { addDays, today } from '../../shared/dates.ts'
import type { Role } from '../../shared/types.ts'
import { requireUser } from '../auth.ts'
import { db, timestamp, transaction } from '../db.ts'
import { HttpError } from '../errors.ts'
import { readAddress, saveAddress } from '../services/addresses.ts'
import { checkCanPost, linkJob } from '../services/buildings.ts'
import { isFree } from '../services/calendar.ts'
import {
  canAnswerPayment,
  findJob,
  getJobDetail,
  isParticipant,
  isReviewWindowOpen,
  listMyJobs,
  listOpenJobs,
} from '../services/jobs.ts'
import { readMaterials, saveMaterials } from '../services/materials.ts'
import { deleteOffer } from '../services/offers.ts'
import { answerPayment, settleDispute } from '../services/payments.ts'
import { answerPriceChange, getAgreedPrice, requestPriceChange } from '../services/priceChanges.ts'
import { canContest, checkNoShow, hasCancelled } from '../services/reliability.ts'
import { appendReview } from '../services/reviewChain.ts'
import { asBody, readChoice, readDay, readId, readInteger, readOptionalChoice, readText } from '../validate.ts'

export const jobRoutes = Router()

const MAX_PRICE = 100_000

// Customers do not need this list, so the server does not give it to them.
jobRoutes.get('/', (req, res) => {
  const user = requireUser(req, 'handyman')
  const category = readOptionalChoice(req.query.category, CATEGORIES, 'service')
  const city = readOptionalChoice(req.query.city, CITY_NAMES, 'city')
  res.json(listOpenJobs(category, city, user))
})

jobRoutes.get('/mine', (req, res) => {
  res.json(listMyJobs(requireUser(req)))
})

jobRoutes.get('/:id', (req, res) => {
  const user = requireUser(req)
  res.json(getJobDetail(findJob(readId(req.params.id)), user))
})

jobRoutes.post('/', (req, res) => {
  const user = requireUser(req, 'customer')
  const body = asBody(req.body)
  const invitedId = body.invitedHandymanId ? readId(body.invitedHandymanId) : null
  if (invitedId && !db.prepare(`SELECT 1 FROM users WHERE id = ? AND role = 'handyman'`).get(invitedId)) {
    throw new HttpError(400, 'The invited handyman does not exist')
  }

  const category = readChoice(body.category, CATEGORIES, 'service')
  const task = readOptionalChoice(body.task ?? '', TASKS[category], 'task')
  const title = readText(body, 'title', 'Title', 5, 100)
  const description = readText(body, 'description', 'Description', 20, 2000)
  const city = readChoice(body.city, CITY_NAMES, 'city')
  const address = readAddress(body.address)
  const isUrgent = body.urgentBonus !== undefined && body.urgentBonus !== null
  const urgentBonus = isUrgent ? readInteger(body, 'urgentBonus', 'Extra for urgent work', 0, MAX_URGENT_BONUS) : null

  const issueId = body.issueId ? readId(body.issueId) : null

  const jobId = transaction(() => {
    if (issueId) checkCanPost(user.id, issueId)
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO jobs (customer_id, invited_handyman_id, category, task, title, description, city,
                           address_id, urgent_bonus, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(user.id, invitedId, category, task, title, description, city, saveAddress(address), urgentBonus, timestamp())
    if (issueId) linkJob(issueId, Number(lastInsertRowid))
    return Number(lastInsertRowid)
  })
  res.status(201).json({ id: jobId })
})

// Sending a second offer for the same job replaces the first one.
jobRoutes.post('/:id/offers', (req, res) => {
  const user = requireUser(req, 'handyman')
  const job = findJob(readId(req.params.id))
  if (job.status !== 'open') throw new HttpError(409, 'This job no longer accepts offers')
  if (hasCancelled(job.id, user.id)) throw new HttpError(409, 'You cancelled this job, so you cannot send a new offer')

  const body = asBody(req.body)
  const price = readInteger(body, 'price', 'Price', 1, MAX_PRICE)
  const startDate = readDay(body, 'startDate', 'Start date')
  const days = readInteger(body, 'days', 'Number of days', 1, MAX_JOB_DAYS)
  const message = readText(body, 'message', 'Message', 10, 1000)
  const materials = readMaterials(body.materials)
  const guaranteeMonths = GUARANTEE_MONTHS.find((months) => months === (body.guaranteeMonths ?? 0))
  if (guaranteeMonths === undefined) throw new HttpError(400, 'Choose a valid guarantee')
  if (job.urgentBonus !== null && startDate > addDays(today(), 1)) {
    throw new HttpError(409, 'This job is urgent, so the work has to start today or tomorrow')
  }
  if (!isFree(user.id, startDate, days)) throw new HttpError(409, 'You are not free on all of these days')

  // The extra is part of the price from the start, so nothing is added later.
  const fullPrice = price + (job.urgentBonus ?? 0)
  transaction(() => {
    deleteOffer(job.id, user.id)
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO offers (job_id, handyman_id, price, start_date, days, message, guarantee_months, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(job.id, user.id, fullPrice, startDate, days, message, guaranteeMonths, timestamp())
    saveMaterials(Number(lastInsertRowid), materials)
  })
  res.status(201).end()
})

/** Loads the job and checks that this user takes part in it with the right role. */
export function loadOwnJob(req: Request, role: Role) {
  const user = requireUser(req, role)
  const job = findJob(readId(req.params.id))
  const ownerId = role === 'customer' ? job.customerId : job.handymanId
  if (ownerId !== user.id) throw new HttpError(403, 'This is not your job')
  return job
}

jobRoutes.post('/:id/accept', (req, res) => {
  const job = loadOwnJob(req, 'customer')
  if (job.status !== 'open') throw new HttpError(409, 'An offer was already accepted or the job is closed')

  const offerId = readId(asBody(req.body).offerId)
  const offer = db
    .prepare('SELECT handyman_id AS handymanId, start_date AS startDate, days FROM offers WHERE id = ? AND job_id = ?')
    .get(offerId, job.id)
  if (!offer) throw new HttpError(404, 'This offer was changed. Look at the new one first.')
  if (!isFree(Number(offer.handymanId), String(offer.startDate), Number(offer.days))) {
    throw new HttpError(409, 'The handyman is no longer free on these days and has to suggest new ones')
  }
  db.prepare(`UPDATE jobs SET status = 'in_progress', accepted_offer_id = ? WHERE id = ?`).run(offerId, job.id)
  res.status(204).end()
})

jobRoutes.post('/:id/cancel', (req, res) => {
  const job = loadOwnJob(req, 'customer')
  if (job.status !== 'open') throw new HttpError(409, 'Only open jobs can be cancelled')
  db.prepare(`UPDATE jobs SET status = 'cancelled', closed_at = ? WHERE id = ?`).run(timestamp(), job.id)
  res.status(204).end()
})

jobRoutes.post('/:id/price-changes', (req, res) => {
  const job = loadOwnJob(req, 'handyman')
  if (job.status !== 'in_progress') throw new HttpError(409, 'This job is not in progress')
  const body = asBody(req.body)
  const newPrice = readInteger(body, 'newPrice', 'New price', 1, MAX_PRICE)
  requestPriceChange(job.id, newPrice, readText(body, 'reason', 'Reason', 10, 300))
  res.status(201).end()
})

jobRoutes.post('/:id/price-changes/answer', (req, res) => {
  const job = loadOwnJob(req, 'customer')
  if (job.status !== 'in_progress') throw new HttpError(409, 'This job is not in progress')
  const { isApproved } = asBody(req.body)
  if (typeof isApproved !== 'boolean') throw new HttpError(400, 'Approve or decline the new price')
  answerPriceChange(job.id, isApproved)
  res.status(204).end()
})

// The handyman says the work is done. Only the customer can confirm it.
jobRoutes.post('/:id/finish', (req, res) => {
  const job = loadOwnJob(req, 'handyman')
  if (job.status !== 'in_progress' || job.finishedAt) throw new HttpError(409, 'This job is not in progress')
  db.prepare('UPDATE jobs SET finished_at = ? WHERE id = ?').run(timestamp(), job.id)
  res.status(204).end()
})

jobRoutes.post('/:id/complete', (req, res) => {
  const job = loadOwnJob(req, 'customer')
  if (job.status !== 'in_progress') throw new HttpError(409, 'This job is not in progress')
  const finalPrice = readInteger(asBody(req.body), 'finalPrice', 'Final price', 0, MAX_PRICE)
  db.prepare(`UPDATE jobs SET status = 'completed', final_price = ?, closed_at = ? WHERE id = ?`).run(
    finalPrice,
    timestamp(),
    job.id,
  )
  res.status(204).end()
})

// The handyman confirms the amount or writes what they really received.
jobRoutes.post('/:id/payment', (req, res) => {
  const user = requireUser(req, 'handyman')
  const job = loadOwnJob(req, 'handyman')
  if (!canAnswerPayment(job, user)) throw new HttpError(409, 'This payment cannot be answered now')
  const body = asBody(req.body)
  const receivedPrice = readInteger(body, 'receivedPrice', 'Received amount', 0, MAX_PRICE)
  answerPayment(job, getAgreedPrice(job.id)!, receivedPrice, body.isLowerPriceAgreed === true)
  res.status(204).end()
})

jobRoutes.post('/:id/payment/settle', (req, res) => {
  const { role } = requireUser(req)
  const job = loadOwnJob(req, role)
  settleDispute(job, getAgreedPrice(job.id)!, role === 'customer')
  res.status(204).end()
})

// Lets a cheated customer leave a review even if the handyman disappeared.
jobRoutes.post('/:id/report', (req, res) => {
  const job = loadOwnJob(req, 'customer')
  if (job.status !== 'in_progress') throw new HttpError(409, 'This job is not in progress')
  const reasons = (Object.keys(PROBLEM_REASONS) as ProblemReason[]).filter((key) => key !== CUSTOMER_NO_SHOW)
  const reason = readChoice(asBody(req.body).reason, reasons, 'reason')
  if (reason === 'no_show') checkNoShow(job)
  closeWithProblem(job.id, reason)
  res.status(204).end()
})

function closeWithProblem(jobId: number, reason: ProblemReason) {
  db.prepare(`UPDATE jobs SET status = 'problem', problem_reason = ?, closed_at = ? WHERE id = ?`).run(reason, timestamp(), jobId)
}

// The handyman came, but nobody opened the door.
jobRoutes.post('/:id/nobody-home', (req, res) => {
  const job = loadOwnJob(req, 'handyman')
  if (job.status !== 'in_progress' || job.finishedAt) throw new HttpError(409, 'This job is not in progress')
  checkNoShow(job)
  closeWithProblem(job.id, CUSTOMER_NO_SHOW)
  res.status(204).end()
})

// We cannot know who is right about a no-show, so the other side may object.
jobRoutes.post('/:id/contest', (req, res) => {
  const user = requireUser(req)
  const job = loadOwnJob(req, user.role)
  if (!canContest(job, user.id)) throw new HttpError(409, 'There is nothing to object to')
  db.prepare('UPDATE jobs SET is_contested = 1 WHERE id = ?').run(job.id)
  res.status(204).end()
})

jobRoutes.post('/:id/reviews', (req, res) => {
  const user = requireUser(req)
  const body = asBody(req.body)
  const rating = readInteger(body, 'rating', 'Rating', 1, 5)
  const comment = readText(body, 'comment', 'Comment', 10, 1000)

  transaction(() => {
    const job = findJob(readId(req.params.id))
    if (!isParticipant(job, user)) throw new HttpError(403, 'Only people who took part in this job can review it')
    if (!isReviewWindowOpen(job)) throw new HttpError(409, 'Reviews are not open for this job')
    if (db.prepare('SELECT 1 FROM reviews WHERE job_id = ? AND author_id = ?').get(job.id, user.id)) {
      throw new HttpError(409, 'You already reviewed this job')
    }
    const subjectId = user.id === job.customerId ? job.handymanId! : job.customerId
    appendReview({ jobId: job.id, authorId: user.id, subjectId, rating, comment })
  })
  res.status(201).end()
})
