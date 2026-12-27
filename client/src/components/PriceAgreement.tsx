import { useState, type FormEvent } from 'react'
import type { JobDetail, PriceChange } from '../../../shared/types.ts'
import { api } from '../api'
import { formatDay, formatPrice } from '../format'
import { useSubmit } from '../hooks/useSubmit'
import Field from './Field'
import { ErrorText } from './Loader'

type PriceAgreementProps = {
  job: JobDetail
  isCustomer: boolean
  onChange: () => void
}

const CHANGE_LABELS = { pending: 'Waiting for approval', approved: 'Approved', declined: 'Declined' }

/** The written agreement: the quote, every requested change and its answer. */
function PriceAgreement({ job, isCustomer, onChange }: PriceAgreementProps) {
  const offer = job.offers.find(({ id }) => id === job.acceptedOfferId)
  // The extra was promised for the first day, even if both moved it later.
  const firstDay = job.dayChanges.find(({ status }) => status === 'accepted')?.oldDay ?? offer?.startDate
  const materials = offer?.materials.filter(({ buyer }) => buyer === 'handyman') ?? []
  const materialsPrice = materials.reduce((sum, { price }) => sum + price, 0)
  const pending = job.priceChanges.find((change) => change.status === 'pending')
  const canChange = job.status === 'in_progress'

  return (
    <section className="drop-shadow-md">
      <div className="receipt rounded-t-2xl">
        <h2 className="text-xl">Price agreement</h2>
        <dl className="mt-3 divide-y-2 divide-dashed divide-slate-200">
          <Row
            label={materialsPrice > 0 ? 'Quote for the work' : 'Quote'}
            note={
              firstDay && job.urgentBonus
                ? `Includes ${formatPrice(job.urgentBonus)} for starting by ${formatDay(firstDay)}. If the work starts later, this extra is not owed.`
                : undefined
            }
            value={formatPrice(offer?.price ?? 0)}
          />
          {job.priceChanges.map((change) => (
            <Row
              key={change.id}
              label={CHANGE_LABELS[change.status]}
              note={change.reason}
              value={formatPrice(change.newPrice)}
              isCrossed={change.status === 'declined'}
            />
          ))}
          {materialsPrice > 0 && <Row label="Materials the handyman buys" note={materials.map(({ name }) => name).join(', ')} value={formatPrice(materialsPrice)} />}
          <Row label="Agreed price" value={formatPrice(job.agreedPrice ?? 0)} isTotal />
          {job.finalPrice !== null && <Row label={job.paymentState === 'confirmed' ? 'Paid' : 'Paid, says the customer'} value={formatPrice(job.finalPrice)} isTotal />}
        </dl>
        {canChange && isCustomer && pending && <AnswerRequest jobId={job.id} change={pending} materialsPrice={materialsPrice} onChange={onChange} />}
        {canChange && !isCustomer && !pending && <RequestChange jobId={job.id} onChange={onChange} />}
        {canChange && isCustomer && !pending && (
          <p className="mt-3 text-sm">Do not pay more than the agreed price unless you approved it here.</p>
        )}
      </div>
    </section>
  )
}

type RowProps = { label: string; value: string; note?: string; isTotal?: boolean; isCrossed?: boolean }

function Row({ label, value, note, isTotal = false, isCrossed = false }: RowProps) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className={isTotal ? 'text-ink font-bold' : ''}>
        {label}
        {note && <span className="block text-sm text-slate-600">{note}</span>}
      </dt>
      <dd className={`text-ink shrink-0 font-extrabold ${isTotal ? 'text-2xl' : 'text-lg'} ${isCrossed ? 'line-through opacity-60' : ''}`}>{value}</dd>
    </div>
  )
}

type AnswerRequestProps = { jobId: number; change: PriceChange; materialsPrice: number; onChange: () => void }

function AnswerRequest({ jobId, change, materialsPrice, onChange }: AnswerRequestProps) {
  const { isBusy, error, submit } = useSubmit()

  function answer(isApproved: boolean) {
    submit(async () => {
      await api.post(`/jobs/${jobId}/price-changes/answer`, { isApproved })
      onChange()
    })
  }

  return (
    <div role="alert" className="bg-signal/25 mt-4 rounded-xl p-4">
      <p className="text-ink font-bold">The handyman asks for {formatPrice(change.newPrice)} for the work.</p>
      {materialsPrice > 0 && <p>With materials you would pay {formatPrice(change.newPrice + materialsPrice)}.</p>}
      <p className="mt-1">You can say no. The old price then stays valid.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button disabled={isBusy} onClick={() => answer(true)} className="btn-primary">Approve {formatPrice(change.newPrice)}</button>
        <button disabled={isBusy} onClick={() => answer(false)} className="btn-secondary">Decline</button>
      </div>
      <ErrorText message={error} />
    </div>
  )
}

function RequestChange({ jobId, onChange }: { jobId: number; onChange: () => void }) {
  const [newPrice, setNewPrice] = useState('')
  const [reason, setReason] = useState('')
  const { isBusy, error, submit } = useSubmit()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      await api.post(`/jobs/${jobId}/price-changes`, { newPrice: Number(newPrice), reason })
      setNewPrice('')
      setReason('')
      onChange()
    })
  }

  return (
    <details className="mt-3">
      <summary className="link">Something unexpected? Ask for a new price</summary>
      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        <Field label="New price for the work in KM, without materials">
          <input type="number" min={1} max={100000} step={1} value={newPrice} onChange={(e) => setNewPrice(e.target.value)} required className="field" />
        </Field>
        <Field label="Why?" hint="The customer has to approve it. Your profile shows how often you raise a price.">
          <input value={reason} onChange={(e) => setReason(e.target.value)} minLength={10} maxLength={300} required className="field" />
        </Field>
        <ErrorText message={error} />
        <button disabled={isBusy} className="btn-primary">Ask the customer</button>
      </form>
    </details>
  )
}

export default PriceAgreement
