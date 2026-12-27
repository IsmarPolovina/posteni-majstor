import { useState, type FormEvent } from 'react'
import type { Category } from '../../../shared/constants.ts'
import { api } from '../api'
import { useSubmit } from '../hooks/useSubmit'
import Field from './Field'
import { ErrorText } from './Loader'
import PhotoPicker, { type PickedPhoto } from './PhotoPicker'
import Select from './Select'

/** Lets a handyman show work from before they joined this site. */
function AddWorkForm({ categories, onAdded }: { categories: Category[]; onAdded: () => void }) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<Category | ''>('')
  const [before, setBefore] = useState<PickedPhoto[]>([])
  const [after, setAfter] = useState<PickedPhoto[]>([])
  const { isBusy, error, submit } = useSubmit()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      const { id } = await api.post<{ id: number }>('/work', { title, category })
      for (const { blob } of before) await api.post(`/work/${id}/photos/before`, blob)
      for (const { blob } of after) await api.post(`/work/${id}/photos/after`, blob)
      setTitle('')
      setCategory('')
      setBefore([])
      setAfter([])
      onAdded()
    })
  }

  return (
    <details className="card">
      <summary className="link">Add older work</summary>
      <form onSubmit={handleSubmit} className="mt-4 max-w-2xl space-y-4">
        <p>Only add your own work. Customers see that these photos were not checked, and they do not change your score.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="What did you do?">
            <input value={title} onChange={(e) => setTitle(e.target.value)} minLength={5} maxLength={100} required className="field" />
          </Field>
          <Field label="Service">
            <Select value={category} options={categories} onChange={setCategory} placeholder="Choose a service" required />
          </Field>
          <PhotoPicker label="Photo before (optional)" photos={before} max={1} onChange={setBefore} />
          <PhotoPicker label="Photo after" photos={after} max={1} onChange={setAfter} />
        </div>
        <ErrorText message={error} />
        <button disabled={isBusy || after.length === 0} className="btn-primary">Add to my profile</button>
      </form>
    </details>
  )
}

export default AddWorkForm
