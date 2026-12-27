import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { useSubmit } from '../hooks/useSubmit'
import Field from './Field'
import { ErrorText } from './Loader'

type ReasonFormProps = {
  /** The text that opens the form. */
  title: string
  label: string
  hint: string
  button: string
  path: string
  /** The name the server expects for the text. */
  field: 'reason' | 'description'
  onSent: () => void
}

/** A closed form for rare actions that need an explanation. */
function ReasonForm({ title, label, hint, button, path, field, onSent }: ReasonFormProps) {
  const [text, setText] = useState('')
  const { isBusy, error, submit } = useSubmit()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      await api.post(path, { [field]: text })
      setText('')
      onSent()
    })
  }

  return (
    <details>
      <summary className="font-semibold text-red-700">{title}</summary>
      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        <Field label={label} hint={hint}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} minLength={10} maxLength={300} rows={2} required className="field" />
        </Field>
        <ErrorText message={error} />
        <button disabled={isBusy} className="btn-danger">{button}</button>
      </form>
    </details>
  )
}

export default ReasonForm
