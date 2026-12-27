import { TriangleAlert } from 'lucide-react'
import type { PaymentRecord } from '../../../shared/types.ts'

/** Shown only when disputes with several people form a pattern. */
function DisputeWarning({ payments }: { payments: PaymentRecord }) {
  if (!payments.hasPattern) return null
  return (
    <div role="note" className="flex gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-900">
      <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p>
        <strong>Be careful with payment.</strong> {payments.disputed} of {payments.total} payments were disputed, with{' '}
        {payments.disputedPeople} different people. We cannot prove who was right, so agree on everything here in writing.
      </p>
    </div>
  )
}

export default DisputeWarning
