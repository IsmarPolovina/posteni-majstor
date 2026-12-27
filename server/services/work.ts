// The gallery of previous work on a handyman's profile. It has two sources:
// finished jobs from this site, and older work the handyman added alone.
import type { Category } from '../../shared/constants.ts'
import type { Review, WorkItem } from '../../shared/types.ts'
import { db } from '../db.ts'
import { listPhotos } from './photos.ts'

type SampleRow = { id: number; category: Category; title: string }

export function listWork(handymanId: number, reviews: Review[]): WorkItem[] {
  const fromJobs = reviews.map((review) => ({
    title: review.jobTitle,
    category: review.category,
    photos: review.photos,
    sampleId: null,
  }))
  const samples = db
    .prepare('SELECT id, category, title FROM work_samples WHERE handyman_id = ? ORDER BY id DESC')
    .all(handymanId) as SampleRow[]
  const fromHandyman = samples.map(({ id, category, title }) => ({
    title,
    category,
    photos: listPhotos({ sampleId: id }),
    sampleId: id,
  }))
  return [...fromJobs, ...fromHandyman].filter(({ photos }) => photos.length > 0)
}
