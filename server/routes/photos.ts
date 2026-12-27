import { Router } from 'express'
import type { CurrentUser } from '../../shared/types.ts'
import { getUser, requireUser } from '../auth.ts'
import { db } from '../db.ts'
import { HttpError } from '../errors.ts'
import { canSeePhotos, findJob, type JobRow } from '../services/jobs.ts'
import { addPhoto, readJpeg } from '../services/photos.ts'
import { readId } from '../validate.ts'

export const photoRoutes = Router()

/** The kind of photo this user may add or remove now, or null. */
function getOwnKind(job: JobRow, user: CurrentUser) {
  if (user.id === job.customerId && job.status === 'open') return 'before'
  if (user.id === job.handymanId && job.status === 'in_progress') return 'after'
  return null
}

// The customer shows the problem, the handyman shows the result.
photoRoutes.post('/jobs/:id/photos', readJpeg, (req, res) => {
  const user = requireUser(req)
  const job = findJob(readId(req.params.id))
  const kind = getOwnKind(job, user)
  if (!kind) throw new HttpError(403, 'You cannot add photos to this job now')
  addPhoto({ jobId: job.id }, kind, req.body)
  res.status(201).end()
})

// Mistakes can be removed as long as photos can be added. Later they are proof.
photoRoutes.post('/jobs/:id/photos/:photoId/remove', (req, res) => {
  const user = requireUser(req)
  const job = findJob(readId(req.params.id))
  const kind = getOwnKind(job, user)
  if (!kind) throw new HttpError(403, 'You cannot remove photos from this job now')
  const { changes } = db
    .prepare('DELETE FROM photos WHERE id = ? AND job_id = ? AND kind = ?')
    .run(readId(req.params.photoId), job.id, kind)
  if (changes === 0) throw new HttpError(404, 'This is not your photo')
  res.status(204).end()
})

photoRoutes.get('/photos/:id', (req, res) => {
  const photo = db.prepare('SELECT job_id AS jobId, image FROM photos WHERE id = ?').get(readId(req.params.id))
  // Photos without a job are on a handyman's public profile.
  const isVisible = photo && (photo.jobId === null || canSeePhotos(findJob(Number(photo.jobId)), getUser(req)))
  if (!isVisible) throw new HttpError(404, 'Not found')
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=300' })
  res.type('image/jpeg').send(Buffer.from(photo.image as Uint8Array))
})
