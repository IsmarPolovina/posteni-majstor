import { Router } from 'express'
import type { SavedHandyman } from '../../shared/types.ts'
import { requireUser } from '../auth.ts'
import { HttpError } from '../errors.ts'
import { findHandyman } from '../services/handymen.ts'
import { listSaved, removeSaved, saveHandyman } from '../services/saved.ts'
import { asBody, readId } from '../validate.ts'

export const savedRoutes = Router()

savedRoutes.get('/', (req, res) => {
  const user = requireUser(req, 'customer')
  const saved: SavedHandyman[] = listSaved(user.id).map(({ handymanId, knownFreeDay }) => {
    const handyman = findHandyman(handymanId, user)!
    // The waiting list needs no background job: we compare the day the customer
    // was told with the first free day right now.
    const isFreeEarlier = knownFreeDay !== null && handyman.nextFreeDay < knownFreeDay
    return { ...handyman, earlierThan: isFreeEarlier ? knownFreeDay : null }
  })
  res.json(saved)
})

savedRoutes.post('/:id', (req, res) => {
  const user = requireUser(req, 'customer')
  const handyman = findHandyman(readId(req.params.id), user)
  if (!handyman) throw new HttpError(404, 'This handyman does not exist')

  const { isSaved, isWaiting } = asBody(req.body)
  if (typeof isSaved !== 'boolean' || typeof isWaiting !== 'boolean') {
    throw new HttpError(400, 'Say whether to save this handyman and whether to wait for an earlier day')
  }
  if (isSaved) saveHandyman(user.id, handyman.id, isWaiting ? handyman.nextFreeDay : null)
  else removeSaved(user.id, handyman.id)
  res.status(204).end()
})
