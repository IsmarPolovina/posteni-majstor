import { ShieldCheck } from 'lucide-react'
import { GUARANTEE_ANSWER_DAYS } from '../../../shared/constants.ts'
import type { Guarantee, JobDetail } from '../../../shared/types.ts'
import { formatDate, formatDay } from '../format'
import ActionButton from './ActionButton'
import ReasonForm from './ReasonForm'

type GuaranteeCardProps = { job: JobDetail; guarantee: Guarantee; isCustomer: boolean; onChange: () => void }

const CLAIM_LABELS = { open: 'Waiting for the repair', fixed: 'Fixed for free', declined: 'Declined by the handyman' }

/** The promise to repair own mistakes for free, and every time it was used. */
function GuaranteeCard({ job, guarantee, isCustomer, onChange }: GuaranteeCardProps) {
  const path = `/jobs/${job.id}/guarantee`
  const isOpen = guarantee.claims.some(({ status }) => status === 'open')

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-xl"><ShieldCheck aria-hidden className="size-5 text-green-800" /> Guarantee until {formatDay(guarantee.endsOn)}</h2>
        <p className="mt-1">If something breaks because of a mistake in the work, {isCustomer ? 'the handyman comes and fixes' : 'you come and fix'} it for free.</p>
      </div>
      {guarantee.claims.map((claim) => (
        <div key={claim.id} className="rounded-xl bg-slate-100 px-4 py-3">
          <p className="text-ink font-bold">{CLAIM_LABELS[claim.status]}</p>
          <p>{claim.description}</p>
          {claim.declineReason && <p className="mt-1"><strong className="text-ink">Handyman:</strong> {claim.declineReason}</p>}
          <p className="text-sm text-slate-600">Reported {formatDate(claim.createdAt)}</p>
        </div>
      ))}
      {isOpen && (
        <>
          <ActionButton path={`${path}/fixed`} className="btn-primary" onDone={onChange}>It is fixed</ActionButton>
          {!isCustomer && (
            <>
              <p className="text-sm">Answer within {GUARANTEE_ANSWER_DAYS} days, or your profile shows this guarantee as ignored.</p>
              <ReasonForm title="This was not my mistake" label="What happened?" hint="The customer sees this. Your profile shows how often you decline." button="Decline" path={`${path}/decline`} field="reason" onSent={onChange} />
            </>
          )}
        </>
      )}
      {guarantee.canClaim && (
        <ReasonForm title="Something broke again" label="What is wrong?" hint="The handyman sees this and your address again until it is fixed." button="Use the guarantee" path={path} field="description" onSent={onChange} />
      )}
    </section>
  )
}

export default GuaranteeCard
