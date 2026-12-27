import { Camera, X } from 'lucide-react'
import type { ChangeEvent } from 'react'
import { useSubmit } from '../hooks/useSubmit'
import { resizePhoto } from '../resizePhoto'
import { ErrorText } from './Loader'

/** A photo chosen in the browser that is not uploaded yet. */
export type PickedPhoto = { blob: Blob; url: string }

type PhotoPickerProps = {
  label: string
  photos: PickedPhoto[]
  max: number
  onChange: (photos: PickedPhoto[]) => void
}

function PhotoPicker({ label, photos, max, onChange }: PhotoPickerProps) {
  const { isBusy, error, submit } = useSubmit()

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])].slice(0, max - photos.length)
    event.target.value = '' // lets the user pick the same file again
    submit(async () => {
      const blobs = await Promise.all(files.map(resizePhoto))
      onChange([...photos, ...blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) }))])
    })
  }

  return (
    <div className="space-y-3">
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-3">
          {photos.map((photo, index) => (
            <li key={photo.url} className="relative">
              <img src={photo.url} alt={`Chosen photo ${index + 1}`} className="aspect-4/3 w-full rounded-xl object-cover" />
              <button
                type="button"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => onChange(photos.filter((item) => item !== photo))}
                className="bg-ink absolute top-1.5 right-1.5 rounded-lg p-1.5 text-white"
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {photos.length < max && (
        <label className="btn-secondary has-focus-visible:outline-brand cursor-pointer has-focus-visible:outline-2">
          <Camera aria-hidden className="size-5" />
          {isBusy ? 'Preparing…' : label}
          <input type="file" accept="image/*" multiple={max > 1} onChange={handleChange} disabled={isBusy} className="sr-only" />
        </label>
      )}
      <ErrorText message={error} />
    </div>
  )
}

export default PhotoPicker
