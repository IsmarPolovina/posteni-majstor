import { useState, type FormEvent } from 'react'
import { CUSTOMER_NO_SHOW, PROBLEM_REASONS, type ProblemReason } from '../../../shared/constants.ts'
import { api } from '../api'
import { useSubmit } from '../hooks/useSubmit'
import Field from './Field'
import { ErrorText } from './Loader'

type CloseJobFormProps = {
  jobId: number
  agreedPrice: number
  onClosed: () => void
}

/** The customer confirms the work and the real price, or reports a problem. */
function CloseJobForm({ jobId, agreedPrice, onClosed }: CloseJobFormProps) {
  const [finalPrice, setFinalPrice] = useState(String(agreedPrice))
  const [reason, setReason] = useState<ProblemReason>('no_show')
  const { isBusy, error, submit } = useSubmit()

  function handleComplete(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      await api.post(`/jobs/${jobId}/complete`, { finalPrice: Number(finalPrice) })
      onClosed()
    })
  }

  function handleReport(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      await api.post(`/jobs/${jobId}/report`, { reason })
      onClosed()
    })
  }

  return (
    <section className="card space-y-5">
      <h2 className="text-xl">How did it go?</h2>
      <ErrorText message={error} />
      <form onSubmit={handleComplete} className="space-y-3">
        <Field label="What did you really pay, in KM?" hint="The handyman has to confirm this amount. If you agreed on a discount, write the lower price.">
          <input type="number" min={0} max={100000} step={1} value={finalPrice} onChange={(e) => setFinalPrice(e.target.value)} required className="field max-w-48" />
        </Field>
        <button disabled={isBusy} className="btn-primary">The work is done</button>
      </form>

      <details className="border-t border-slate-200 pt-4">
        <summary className="font-semibold text-red-700">The handyman did not come, or something went wrong</summary>
        <form onSubmit={handleReport} className="mt-3 space-y-3">
          <Field label="What happened?" hint="The job closes and you can leave a review straight away.">
            <select value={reason} onChange={(e) => setReason(e.target.value as ProblemReason)} className="field">
              {Object.entries(PROBLEM_REASONS).filter(([key]) => key !== CUSTOMER_NO_SHOW).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </Field>
          <button disabled={isBusy} className="btn-danger">Report problem</button>
        </form>
      </details>
    </section>
  )
}

export default CloseJobForm
