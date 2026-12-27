import { CalendarDays } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { addDays, today } from '../../../shared/dates.ts'
import type { JobDetail } from '../../../shared/types.ts'
import { api } from '../api'
import { formatDay, formatDayRange } from '../format'
import { useSubmit } from '../hooks/useSubmit'
import ActionButton from './ActionButton'
import Field from './Field'
import { ErrorText } from './Loader'

type DayAgreementProps = { job: JobDetail; isCustomer: boolean; onChange: () => void }

/** The day both sides agreed on, and suggestions to move it. */
function DayAgreement({ job, isCustomer, onChange }: DayAgreementProps) {
  const offer = job.offers.find(({ id }) => id === job.acceptedOfferId)
  if (!offer) return null

  const canChange = job.status === 'in_progress' && !job.finishedAt
  const pending = job.dayChanges.find(({ status }) => status === 'pending')
  const last = job.dayChanges.at(-1)
  const isMine = pending?.proposedBy === (isCustomer ? 'customer' : 'handyman')
  const answerPath = `/jobs/${job.id}/day/answer`

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-xl"><CalendarDays aria-hidden className="size-5" /> Agreed day</h2>
        <p className="text-ink mt-1 text-2xl font-extrabold">{formatDayRange(offer.startDate, offer.days)}</p>
        {last?.status === 'accepted' && <p className="text-sm">Moved from {formatDay(last.oldDay)}. Both sides agreed.</p>}
        {last?.status === 'declined' && canChange && <p className="text-sm">The suggested {formatDay(last.newDay)} was declined, so this day stays.</p>}
      </div>
      {canChange && pending && isMine && <p>You suggested <strong>{formatDay(pending.newDay)}</strong>. The old day counts until the other side agrees.</p>}
      {canChange && pending && !isMine && (
        <div role="alert" className="bg-signal/25 space-y-3 rounded-xl p-4">
          <p className="text-ink font-bold">{job.contact!.name} suggests {formatDay(pending.newDay)} instead.</p>
          <div className="flex flex-wrap gap-2">
            <ActionButton path={answerPath} body={{ isAccepted: true }} className="btn-primary" onDone={onChange}>Agree to the new day</ActionButton>
            <ActionButton path={answerPath} body={{ isAccepted: false }} onDone={onChange}>Keep the old day</ActionButton>
          </div>
        </div>
      )}
      {canChange && (!pending || isMine) && <SuggestDay jobId={job.id} onSent={onChange} />}
    </section>
  )
}

function SuggestDay({ jobId, onSent }: { jobId: number; onSent: () => void }) {
  const [day, setDay] = useState('')
  const { isBusy, error, submit } = useSubmit()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      await api.post(`/jobs/${jobId}/day`, { day })
      setDay('')
      onSent()
    })
  }

  return (
    <details>
      <summary className="link">Suggest another day</summary>
      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        <Field label="New day" hint="Did you agree on a new day by phone? Save it here, or the old day still counts.">
          <input type="date" value={day} min={today()} max={addDays(today(), 365)} onChange={(e) => setDay(e.target.value)} required className="field max-w-56" />
        </Field>
        <ErrorText message={error} />
        <button disabled={isBusy} className="btn-primary">Send suggestion</button>
      </form>
    </details>
  )
}

export default DayAgreement
