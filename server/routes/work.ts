// Lets a handyman show work from before they joined this site.
import { Router } from 'express'
import { CATEGORIES, MAX_WORK_SAMPLES } from '../../shared/constants.ts'
import { requireUser } from '../auth.ts'
import { db, timestamp, transaction } from '../db.ts'
import { HttpError } from '../errors.ts'
import { addPhoto, readJpeg } from '../services/photos.ts'
import { asBody, readChoice, readId, readText } from '../validate.ts'

export const workRoutes = Router()

function checkOwner(sampleId: number, handymanId: number) {
  if (!db.prepare('SELECT 1 FROM work_samples WHERE id = ? AND handyman_id = ?').get(sampleId, handymanId)) {
    throw new HttpError(404, 'This work does not exist on your profile')
  }
}

workRoutes.post('/', (req, res) => {
  const user = requireUser(req, 'handyman')
  const body = asBody(req.body)
  const category = readChoice(body.category, CATEGORIES, 'service')
  const title = readText(body, 'title', 'Title', 5, 100)
  const existing = db.prepare('SELECT COUNT(*) AS count FROM work_samples WHERE handyman_id = ?').get(user.id)
  if (Number(existing?.count) >= MAX_WORK_SAMPLES) {
    throw new HttpError(409, `You can add up to ${MAX_WORK_SAMPLES} pieces of older work`)
  }

  const { lastInsertRowid } = db
    .prepare('INSERT INTO work_samples (handyman_id, category, title, created_at) VALUES (?, ?, ?, ?)')
    .run(user.id, category, title, timestamp())
  res.status(201).json({ id: Number(lastInsertRowid) })
})

workRoutes.post('/:id/photos/:kind', readJpeg, (req, res) => {
  const user = requireUser(req, 'handyman')
  const sampleId = readId(req.params.id)
  checkOwner(sampleId, user.id)
  addPhoto({ sampleId }, readChoice(req.params.kind, ['before', 'after'], 'kind of photo'), req.body)
  res.status(201).end()
})

workRoutes.post('/:id/delete', (req, res) => {
  const user = requireUser(req, 'handyman')
  const sampleId = readId(req.params.id)
  checkOwner(sampleId, user.id)
  transaction(() => {
    db.prepare('DELETE FROM photos WHERE sample_id = ?').run(sampleId)
    db.prepare('DELETE FROM work_samples WHERE id = ?').run(sampleId)
  })
  res.status(204).end()
})
