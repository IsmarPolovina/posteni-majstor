import { useState, type FormEvent } from 'react'
import { PRICE_TOLERANCE, PROBLEM_REASONS } from '../../../shared/constants.ts'
import type { PaymentState, Review } from '../../../shared/types.ts'
import { api } from '../api'
import { formatDate, formatPrice } from '../format'
import { useSubmit } from '../hooks/useSubmit'
import { ErrorText } from './Loader'
import { PhotoStrip } from './Photos'
import { Stars } from './Stars'

const PAYMENT_NOTES: Partial<Record<PaymentState, string>> = {
  confirmed: 'Confirmed by both',
  disputed: 'Disputed, so the price does not count',
  waiting: 'Not confirmed yet',
  unanswered: 'The handyman did not object',
}

type ReviewCardProps = {
  review: Review
  canReply: boolean
  onReplied: () => void
}

/** Looks like a receipt: what was promised, what was paid, and the opinion. */
function ReviewCard({ review, canReply, onReplied }: ReviewCardProps) {
  const { quotedPrice, agreedPrice, finalPrice, receivedPrice, paymentState } = review
  const isDisputed = paymentState === 'disputed'
  const isOverpriced = !isDisputed && finalPrice !== null && finalPrice > agreedPrice * PRICE_TOLERANCE

  return (
    <article className="card grid gap-5 sm:grid-cols-[1fr_13rem]">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <Stars rating={review.rating} />
          <h3>{review.jobTitle}</h3>
        </div>
        <p className="mt-2">{review.comment}</p>
        <p className="mt-2 text-sm text-slate-600">
          {review.authorName}, {formatDate(review.createdAt)}
        </p>
        {review.photos.length > 0 && <div className="mt-4"><PhotoStrip photos={review.photos} /></div>}
        {review.reply && (
          <p className="mt-3 rounded-lg bg-slate-100 px-4 py-3">
            <strong className="text-ink">Reply:</strong> {review.reply}
          </p>
        )}
        {canReply && !review.reply && <ReplyForm reviewId={review.id} onReplied={onReplied} />}
      </div>

      <dl className="self-start border-t border-dashed border-slate-300 pt-4 text-sm tabular-nums sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
        <ReceiptRow label="Quoted" value={formatPrice(quotedPrice)} />
        {agreedPrice !== quotedPrice && <ReceiptRow label="Approved change" value={formatPrice(agreedPrice)} />}
        <ReceiptRow
          label={isDisputed ? 'Customer says' : 'Paid'}
          value={finalPrice === null ? 'Not recorded' : formatPrice(finalPrice)}
          isBad={isOverpriced}
        />
        {isDisputed && <ReceiptRow label="Handyman says" value={formatPrice(receivedPrice ?? 0)} />}
        {PAYMENT_NOTES[paymentState] && <p className="mb-1 text-slate-600">{PAYMENT_NOTES[paymentState]}</p>}
        <ReceiptRow label="Counts" value={`${Math.round(review.weight * 100)}%`} />
        {review.problemReason && (
          <p className="mt-2 font-semibold text-red-700">{PROBLEM_REASONS[review.problemReason]}{review.isContested && ' (the other side objects)'}</p>
        )}
        {review.weightReasons.map((reason) => (
          <p key={reason} className="mt-2 text-slate-600">{reason}</p>
        ))}
      </dl>
    </article>
  )
}

function ReceiptRow({ label, value, isBad = false }: { label: string; value: string; isBad?: boolean }) {
  return (
    <div className="flex justify-between gap-3 py-0.5">
      <dt className="text-slate-600">{label}</dt>
      <dd className={`font-semibold ${isBad ? 'text-red-700' : 'text-slate-900'}`}>{value}</dd>
    </div>
  )
}

function ReplyForm({ reviewId, onReplied }: { reviewId: number; onReplied: () => void }) {
  const [text, setText] = useState('')
  const { isBusy, error, submit } = useSubmit()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      await api.post(`/reviews/${reviewId}/reply`, { text })
      onReplied()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-2">
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Your public reply"
          placeholder="Reply publicly (only once)"
          minLength={5}
          maxLength={500}
          required
          className="field"
        />
        <button disabled={isBusy} className="btn-secondary">Reply</button>
      </div>
      <ErrorText message={error} />
    </form>
  )
}

export default ReviewCard
