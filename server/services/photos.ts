import express from 'express'
import { MAX_PHOTOS } from '../../shared/constants.ts'
import type { Photo } from '../../shared/types.ts'
import { db, timestamp } from '../db.ts'
import { HttpError } from '../errors.ts'

/** A photo belongs either to a job or to older work a handyman added. */
export type PhotoOwner = { jobId: number } | { sampleId: number }

const JPEG_START = Buffer.from([0xff, 0xd8, 0xff])

export const readJpeg = express.raw({ type: 'image/jpeg', limit: '1mb' })

function toColumns(owner: PhotoOwner) {
  return 'jobId' in owner ? { jobId: owner.jobId, sampleId: null } : { jobId: null, sampleId: owner.sampleId }
}

/** Only ids and kinds. The browser loads each image from /api/photos/:id. */
export function listPhotos(owner: PhotoOwner): Photo[] {
  const { jobId, sampleId } = toColumns(owner)
  return db
    .prepare('SELECT id, kind FROM photos WHERE job_id = ? OR sample_id = ? ORDER BY id')
    .all(jobId, sampleId) as Photo[]
}

export function addPhoto(owner: PhotoOwner, kind: Photo['kind'], image: unknown) {
  // The file type is checked by its content, not by what the browser claims.
  if (!Buffer.isBuffer(image) || !image.subarray(0, 3).equals(JPEG_START)) {
    throw new HttpError(400, 'Only JPEG photos are accepted')
  }
  if (listPhotos(owner).filter((photo) => photo.kind === kind).length >= MAX_PHOTOS) {
    throw new HttpError(409, `You can add up to ${MAX_PHOTOS} photos`)
  }

  const { jobId, sampleId } = toColumns(owner)
  db.prepare('INSERT INTO photos (job_id, sample_id, kind, image, created_at) VALUES (?, ?, ?, ?, ?)').run(
    jobId,
    sampleId,
    kind,
    image,
    timestamp(),
  )
}
