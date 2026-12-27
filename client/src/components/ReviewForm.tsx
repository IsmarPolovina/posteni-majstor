import { useState, type FormEvent } from 'react'
import { REVIEW_WINDOW_DAYS } from '../../../shared/constants.ts'
import { api } from '../api'
import { useSubmit } from '../hooks/useSubmit'
import Field from './Field'
import { ErrorText } from './Loader'
import { StarInput } from './Stars'

type ReviewFormProps = {
  jobId: number
  aboutName: string
  onSent: () => void
}

function ReviewForm({ jobId, aboutName, onSent }: ReviewFormProps) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const { isBusy, error, submit } = useSubmit()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      await api.post(`/jobs/${jobId}/reviews`, { rating, comment })
      onSent()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4">
      <h2 className="text-xl">Review {aboutName}</h2>
      <p>
        {aboutName} cannot see this until they review you too, or until {REVIEW_WINDOW_DAYS} days have passed. You
        cannot change it later.
      </p>
      <StarInput value={rating} onChange={setRating} />
      <Field label="What should others know?">
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} minLength={10} maxLength={1000} rows={3} required className="field" />
      </Field>
      <ErrorText message={error} />
      <button disabled={isBusy} className="btn-primary">Submit review</button>
    </form>
  )
}

export default ReviewForm
