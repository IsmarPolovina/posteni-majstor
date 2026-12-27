// What can happen after an offer is accepted: shopping, a new day, cancelling, guarantee.
import { Router } from 'express'
import { today } from '../../shared/dates.ts'
import { requireUser } from '../auth.ts'
import { transaction } from '../db.ts'
import { HttpError } from '../errors.ts'
import { answerDay, suggestDay } from '../services/dayChanges.ts'
import { addClaim, closeClaim } from '../services/guarantee.ts'
import { markBought, setBuyer } from '../services/materials.ts'
import { cancelByHandyman, getStartDate, repostJob } from '../services/reliability.ts'
import { asBody, readChoice, readDay, readId, readText } from '../validate.ts'
import { loadOwnJob } from './jobs.ts'

export const jobExtraRoutes = Router()

jobExtraRoutes.post('/:id/cancel-booking', (req, res) => {
  const reason = readText(asBody(req.body), 'reason', 'Reason', 10, 300)
  transaction(() => cancelByHandyman(loadOwnJob(req, 'handyman'), reason))
  res.status(204).end()
})

jobExtraRoutes.post('/:id/repost', (req, res) => {
  const id = transaction(() => repostJob(loadOwnJob(req, 'customer')))
  res.status(201).json({ id })
})

// Changes the price, so only the customer decides and only until the work starts.
jobExtraRoutes.post('/:id/materials/:materialId/buyer', (req, res) => {
  const job = loadOwnJob(req, 'customer')
  if (job.status !== 'in_progress' || job.finishedAt || today() > getStartDate(job)) {
    throw new HttpError(409, 'The work has started, so this cannot be changed any more')
  }
  const buyer = readChoice(asBody(req.body).buyer, ['customer', 'handyman'], 'buyer')
  setBuyer(job.acceptedOfferId!, readId(req.params.materialId), buyer)
  res.status(204).end()
})

jobExtraRoutes.post('/:id/materials/:materialId/bought', (req, res) => {
  const { role } = requireUser(req)
  const job = loadOwnJob(req, role)
  if (job.status !== 'in_progress') throw new HttpError(409, 'This job is not in progress')
  markBought(job.acceptedOfferId!, readId(req.params.materialId), role)
  res.status(204).end()
})

jobExtraRoutes.post('/:id/day', (req, res) => {
  const { role } = requireUser(req)
  const newDay = readDay(asBody(req.body), 'day', 'New day')
  transaction(() => suggestDay(loadOwnJob(req, role), role, newDay))
  res.status(201).end()
})

jobExtraRoutes.post('/:id/day/answer', (req, res) => {
  const { role } = requireUser(req)
  const { isAccepted } = asBody(req.body)
  if (typeof isAccepted !== 'boolean') throw new HttpError(400, 'Accept or decline the new day')
  transaction(() => answerDay(loadOwnJob(req, role), role, isAccepted))
  res.status(204).end()
})

jobExtraRoutes.post('/:id/guarantee', (req, res) => {
  const user = requireUser(req, 'customer')
  const description = readText(asBody(req.body), 'description', 'Description', 10, 500)
  addClaim(loadOwnJob(req, 'customer'), user, description)
  res.status(201).end()
})

jobExtraRoutes.post('/:id/guarantee/fixed', (req, res) => {
  closeClaim(loadOwnJob(req, requireUser(req).role).id, null)
  res.status(204).end()
})

jobExtraRoutes.post('/:id/guarantee/decline', (req, res) => {
  const reason = readText(asBody(req.body), 'reason', 'Reason', 10, 500)
  closeClaim(loadOwnJob(req, 'handyman').id, reason)
  res.status(204).end()
})
