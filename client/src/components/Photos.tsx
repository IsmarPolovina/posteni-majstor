import { Camera, X } from 'lucide-react'
import type { ChangeEvent } from 'react'
import { MAX_PHOTOS } from '../../../shared/constants.ts'
import type { Photo } from '../../../shared/types.ts'
import { api } from '../api'
import { useSubmit } from '../hooks/useSubmit'
import { resizePhoto } from '../resizePhoto'
import ActionButton from './ActionButton'
import { ErrorText } from './Loader'

const LABELS = { before: 'Before', after: 'After' }

type PhotoStripProps = {
  photos: Photo[]
  /** Set when this user may remove their own photos of one kind. */
  removable?: { jobId: number; kind: Photo['kind']; onRemoved: () => void }
}

export function PhotoStrip({ photos, removable }: PhotoStripProps) {
  if (photos.length === 0) return null
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {photos.map((photo) => (
        <li key={photo.id} className="relative">
          <a href={`/api/photos/${photo.id}`} target="_blank" rel="noreferrer">
            <img src={`/api/photos/${photo.id}`} alt={`${LABELS[photo.kind]} the work`} className="aspect-4/3 w-full rounded-xl object-cover" />
          </a>
          <span className={`absolute top-2 left-2 rounded-lg px-2 py-0.5 text-sm font-bold ${photo.kind === 'after' ? 'bg-signal text-ink' : 'bg-ink text-white'}`}>
            {LABELS[photo.kind]}
          </span>
          {removable?.kind === photo.kind && (
            <div className="absolute right-2 bottom-2">
              <ActionButton
                path={`/jobs/${removable.jobId}/photos/${photo.id}/remove`}
                className="text-ink flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-sm font-bold shadow hover:text-red-700"
                onDone={removable.onRemoved}
              >
                <X aria-hidden className="size-4" /> Remove
              </ActionButton>
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

type PhotoUploadProps = {
  jobId: number
  kind: Photo['kind']
  photos: Photo[]
  onAdded: () => void
}

export function PhotoUpload({ jobId, kind, photos, onAdded }: PhotoUploadProps) {
  const { isBusy, error, submit } = useSubmit()
  if (photos.filter((photo) => photo.kind === kind).length >= MAX_PHOTOS) return null

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // lets the user pick the same file again
    if (!file) return
    submit(async () => {
      await api.post(`/jobs/${jobId}/photos`, await resizePhoto(file))
      onAdded()
    })
  }

  return (
    <div className="space-y-2">
      <label className="btn-secondary has-focus-visible:outline-brand cursor-pointer has-focus-visible:outline-2">
        <Camera aria-hidden className="size-5" />
        {isBusy ? 'Uploading…' : kind === 'before' ? 'Add a photo of the problem' : 'Add a photo of the result'}
        <input type="file" accept="image/*" onChange={handleChange} disabled={isBusy} className="sr-only" />
      </label>
      <p className="text-sm text-slate-600">
        {kind === 'before' ? 'Handymen see it while the job is open. After the reviews it is also shown with their previous work.' : 'After the reviews it is shown on your profile as real work from this site.'}
      </p>
      <ErrorText message={error} />
    </div>
  )
}
