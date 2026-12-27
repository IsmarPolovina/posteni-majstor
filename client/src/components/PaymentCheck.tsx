import { CircleCheck, Scale } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { JobDetail } from '../../../shared/types.ts'
import { api } from '../api'
import { formatPrice } from '../format'
import { useSubmit } from '../hooks/useSubmit'
import Field from './Field'
import { ErrorText } from './Loader'

type PaymentCheckProps = {
  job: JobDetail
  isCustomer: boolean
  onChange: () => void
}

/** After the job, both sides say how much money changed hands. */
function PaymentCheck({ job, isCustomer, onChange }: PaymentCheckProps) {
  if (job.canAnswerPayment) return <AnswerForm job={job} onChange={onChange} />
  if (job.paymentState === 'disputed') return <Dispute job={job} isCustomer={isCustomer} onChange={onChange} />
  if (job.paymentState === 'confirmed') {
    return (
      <p className="card flex items-center gap-2 font-semibold text-green-800">
        <CircleCheck aria-hidden className="size-5 shrink-0" /> Both sides confirmed the payment.
      </p>
    )
  }
  if (job.paymentState === 'waiting' && isCustomer) {
    return <p className="card">{job.contact!.name} still has to confirm that they received {formatPrice(job.finalPrice!)}.</p>
  }
  return null
}

function AnswerForm({ job, onChange }: { job: JobDetail; onChange: () => void }) {
  const agreedPrice = job.agreedPrice ?? 0
  const claimedPrice = job.finalPrice ?? agreedPrice
  const [received, setReceived] = useState(String(claimedPrice))
  const [isLowerPriceAgreed, setIsLowerPriceAgreed] = useState(false)
  const { isBusy, error, submit } = useSubmit()

  const receivedPrice = Number(received)
  const isLess = receivedPrice < agreedPrice
  const isMatch = received !== '' && receivedPrice === claimedPrice && (!isLess || isLowerPriceAgreed)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      await api.post(`/jobs/${job.id}/payment`, { receivedPrice, isLowerPriceAgreed: isLess && isLowerPriceAgreed })
      onChange()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4">
      <h2 className="text-xl">Did you get your money?</h2>
      <p>
        {job.finalPrice === null ? 'The customer did not write what they paid.' : `The customer says they paid ${formatPrice(job.finalPrice)}.`}{' '}
        You agreed on {formatPrice(agreedPrice)}.
      </p>
      <Field label="What did you really receive, in KM?">
        <input type="number" min={0} max={100000} step={1} value={received} onChange={(e) => setReceived(e.target.value)} required className="field max-w-48" />
      </Field>
      {received !== '' && isLess && (
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={isLowerPriceAgreed} onChange={(e) => setIsLowerPriceAgreed(e.target.checked)} className="accent-brand mt-0.5 size-5" />
          I agreed to this lower price
        </label>
      )}
      <ErrorText message={error} />
      <button disabled={isBusy} className={isMatch ? 'btn-primary' : 'btn-danger'}>
        {isMatch ? 'Confirm the payment' : 'Open a dispute'}
      </button>
      <p className="text-sm text-slate-600">If you do not answer in time, the customer’s amount counts.</p>
    </form>
  )
}

function Dispute({ job, isCustomer, onChange }: PaymentCheckProps) {
  const { isBusy, error, submit } = useSubmit()
  const agreedPrice = job.agreedPrice ?? 0
  const claimedPrice = job.finalPrice ?? agreedPrice
  const receivedPrice = job.receivedPrice ?? 0
  const isSameAmount = claimedPrice === receivedPrice

  function handleSettle() {
    submit(async () => {
      await api.post(`/jobs/${job.id}/payment/settle`)
      onChange()
    })
  }

  return (
    <section className="card space-y-4 border-2 border-amber-400">
      <h2 className="flex items-center gap-2 text-xl"><Scale aria-hidden className="size-5" /> Payment disputed</h2>
      <dl className="grid grid-cols-3 gap-3">
        <Amount label="Agreed" value={agreedPrice} />
        <Amount label="Customer says" value={claimedPrice} />
        <Amount label="Handyman says" value={receivedPrice} />
      </dl>
      <p>
        {isSameAmount
          ? 'Less was paid than agreed, and the handyman did not accept the lower price.'
          : 'The two amounts do not match. We cannot see cash, so we do not decide who is right.'}{' '}
        The price does not count for anybody until you settle it.
      </p>
      <ErrorText message={error} />
      {isCustomer && isSameAmount && <p className="font-semibold">Pay the rest or agree on a discount. Then the handyman can close the dispute.</p>}
      {isCustomer && !isSameAmount && (
        <button disabled={isBusy} onClick={handleSettle} className="btn-secondary">I made a mistake, {formatPrice(receivedPrice)} is right</button>
      )}
      {!isCustomer && (
        <button disabled={isBusy} onClick={handleSettle} className="btn-secondary">Settled, I accept {formatPrice(claimedPrice)}</button>
      )}
    </section>
  )
}

function Amount({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="text-ink text-xl font-extrabold tabular-nums">{formatPrice(value)}</dd>
    </div>
  )
}

export default PaymentCheck
