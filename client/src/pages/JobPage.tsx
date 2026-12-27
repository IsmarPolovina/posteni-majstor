import { useState } from 'react'
import { AUTO_COMPLETE_DAYS, PROBLEM_REASONS } from '../../../shared/constants.ts'
import { addDays, today } from '../../../shared/dates.ts'
import type { CurrentUser, JobDetail } from '../../../shared/types.ts'
import { api } from '../api'
import ActionButton from '../components/ActionButton'
import AddressCard from '../components/AddressCard'
import CategoryIcon from '../components/CategoryIcon'
import CloseJobForm from '../components/CloseJobForm'
import DayAgreement from '../components/DayAgreement'
import DisputeWarning from '../components/DisputeWarning'
import GuaranteeCard from '../components/GuaranteeCard'
import JobTimeline from '../components/JobTimeline'
import Loader, { ErrorText } from '../components/Loader'
import OfferForm from '../components/OfferForm'
import OfferList from '../components/OfferList'
import { PhotoStrip, PhotoUpload } from '../components/Photos'
import PaymentCheck from '../components/PaymentCheck'
import PriceAgreement from '../components/PriceAgreement'
import ReasonForm from '../components/ReasonForm'
import ReputationLine from '../components/ReputationLine'
import ReviewForm from '../components/ReviewForm'
import ScoreBadge from '../components/ScoreBadge'
import ShoppingList from '../components/ShoppingList'
import UrgentTag from '../components/UrgentTag'
import { formatDate, STATUS_LABELS } from '../format'
import { useFetch } from '../hooks/useFetch'
import { navigate } from '../hooks/useRoute'
import { useSubmit } from '../hooks/useSubmit'

// Keeps both windows in sync while customer and handyman work on the same job.
const REFRESH_MS = 4000

function JobPage({ id, user }: { id: string; user: CurrentUser }) {
  const { data, error, reload } = useFetch<JobDetail>(`/jobs/${id}`, REFRESH_MS)

  return (
    <Loader data={data} error={error}>
      {(job) => (
        <div className="page max-w-3xl space-y-6">
          <JobInfo job={job} user={user} onChange={reload} />
          {job.cancelledBy && (
            <p role="status" className="bg-signal text-ink rounded-2xl p-4">
              <strong>{job.cancelledBy} cancelled.</strong> Your job is open again, and you can accept another offer right away.
            </p>
          )}
          {(job.contact || job.address) && <AddressCard job={job} isCustomer={user.id === job.customer.id} />}
          {job.contact && <DayAgreement job={job} isCustomer={user.id === job.customer.id} onChange={reload} />}
          {job.contact && <PriceAgreement job={job} isCustomer={user.id === job.customer.id} onChange={reload} />}
          <Materials job={job} user={user} onChange={reload} />
          <PaymentCheck job={job} isCustomer={user.id === job.customer.id} onChange={reload} />
          {job.guarantee && <GuaranteeCard job={job} guarantee={job.guarantee} isCustomer={user.id === job.customer.id} onChange={reload} />}
          <NextStep job={job} user={user} onChange={reload} />
          {user.id === job.customer.id && <NextTime job={job} />}
          <Offers job={job} user={user} onChange={reload} />
        </div>
      )}
    </Loader>
  )
}

function JobInfo({ job, user, onChange }: SectionProps) {
  const isCustomer = user.id === job.customer.id
  // The same rule as on the server: who may still change which photos.
  const canChangeBefore = isCustomer && job.status === 'open'
  const canChangeAfter = !isCustomer && job.status === 'in_progress' && job.contact !== null
  const ownKind = canChangeBefore ? 'before' : canChangeAfter ? 'after' : undefined
  return (
    <section className="card space-y-5">
      <div>
        <p className="text-brand flex flex-wrap items-center gap-2 font-semibold">
          <CategoryIcon category={job.category} />
          {job.task ?? job.category}
          <UrgentTag bonus={job.urgentBonus} />
          <span className="ml-auto rounded-lg bg-slate-200 px-2.5 py-0.5 text-sm font-bold text-slate-800">{STATUS_LABELS[job.status]}</span>
        </p>
        <h1 className="mt-2 text-4xl">{job.title}</h1>
        <p className="mt-3 max-w-prose text-lg whitespace-pre-line">{job.description}</p>
      </div>
      <PhotoStrip photos={job.photos} removable={ownKind && { jobId: job.id, kind: ownKind, onRemoved: onChange }} />
      {isCustomer && job.status === 'open' && <PhotoUpload jobId={job.id} kind="before" photos={job.photos} onAdded={onChange} />}
      {job.status !== 'cancelled' && <JobTimeline job={job} />}
      <div className="flex items-center justify-between gap-4 border-t-2 border-slate-100 pt-4">
        <div>
        <p className="text-sm text-slate-600">
          Posted by <strong>{job.customer.name}</strong> in {job.city}, {formatDate(job.createdAt)}
        </p>
          <ReputationLine reputation={job.customer.reputation} />
        </div>
        <ScoreBadge reputation={job.customer.reputation} />
      </div>
      {!isCustomer && <DisputeWarning payments={job.customer.reputation.payments} />}
      {job.problemReason && (
        <div className="space-y-2">
          <p className="font-semibold text-red-700">
            Problem: {PROBLEM_REASONS[job.problemReason]}{job.isContested && ', but the other side says this is not true'}
          </p>
          {job.canContest && (
            <>
              <p>Is this wrong? If you object, it does not count as a no-show. Your profile shows how often you object.</p>
              <ActionButton path={`/jobs/${job.id}/contest`} onDone={onChange}>This is not true</ActionButton>
            </>
          )}
        </div>
      )}
    </section>
  )
}

type SectionProps = {
  job: JobDetail
  user: CurrentUser
  onChange: () => void
}

/** Shows the one thing this user can do now, depending on role and status. */
function NextStep({ job, user, onChange }: SectionProps) {
  const isCustomer = user.id === job.customer.id

  if (job.status === 'open') {
    if (user.role === 'handyman') {
      if (job.youCancelled) return <p className="card">You cancelled this job, so it is open for other handymen.</p>
      if (job.offers.length === 0) return <OfferForm jobId={job.id} category={job.category} task={job.task} urgentBonus={job.urgentBonus} onSent={onChange} />
      return <ChangeOffer job={job} onChange={onChange} />
    }
    if (isCustomer) return <ActionButton path={`/jobs/${job.id}/cancel`} onDone={onChange}>Cancel this job</ActionButton>
    return null
  }

  if (job.status === 'in_progress' && job.contact) {
    if (isCustomer) {
      // The key fills in the new price again after a change was approved.
      return (
        <CloseJobForm key={job.agreedPrice} jobId={job.id} agreedPrice={job.agreedPrice ?? 0} onClosed={onChange} />
      )
    }
    return (
      <section className="card space-y-5">
        <PhotoUpload jobId={job.id} kind="after" photos={job.photos} onAdded={onChange} />
        {job.finishedAt ? (
          <p>You marked this as finished. The customer has {AUTO_COMPLETE_DAYS} days to confirm, then it closes by itself.</p>
        ) : (
          <>
            <ActionButton path={`/jobs/${job.id}/finish`} onDone={onChange}>I finished the work</ActionButton>
            {today() >= job.offers[0].startDate && (
              <details>
                <summary className="font-semibold text-red-700">I came, but the customer was not home</summary>
                <div className="mt-3 space-y-3">
                  <p>Call first. If you report this, the job closes and other handymen see it. The customer can object.</p>
                  <ActionButton path={`/jobs/${job.id}/nobody-home`} className="btn-danger" onDone={onChange}>Report that nobody was home</ActionButton>
                </div>
              </details>
            )}
            <ReasonForm
              title="I cannot do this job"
              label="Why do you cancel?"
              hint="The job opens again for others. Your profile counts cancelled bookings, and cancelling on the agreed day is shown in red."
              button="Cancel my booking"
              path={`/jobs/${job.id}/cancel-booking`}
              field="reason"
              onSent={onChange}
            />
          </>
        )}
      </section>
    )
  }

  if (job.canReview) return <ReviewForm jobId={job.id} aboutName={job.contact!.name} onSent={onChange} />
  if (job.youReviewed) return <ReviewStatus job={job} isCustomer={isCustomer} />
  return null
}

function ChangeOffer({ job, onChange }: { job: JobDetail; onChange: () => void }) {
  const [isOpen, setIsOpen] = useState(false)
  const [offer] = job.offers

  if (!isOpen) {
    return (
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <p>{offer.isStillFree ? 'Your offer was sent. You can change it until the customer accepts.' : 'Another job took these days. Suggest new ones.'}</p>
        <button onClick={() => setIsOpen(true)} className="btn-secondary">Change my offer</button>
      </div>
    )
  }
  return (
    <OfferForm
      jobId={job.id}
      category={job.category}
      task={job.task}
      urgentBonus={job.urgentBonus}
      oldOffer={offer}
      onSent={() => {
        setIsOpen(false)
        onChange()
      }}
    />
  )
}

function ReviewStatus({ job, isCustomer }: { job: JobDetail; isCustomer: boolean }) {
  if (!job.reviewsPublished) {
    return <p className="card">Your review is saved. It stays hidden until {job.contact!.name} writes one too, or the review period ends.</p>
  }
  const handymanId = isCustomer ? job.contact!.id : job.offers[0].handymanId
  return (
    <p className="card">
      The reviews are public. <a href={`#/handymen/${handymanId}`} className="link">See them on the profile</a>
    </p>
  )
}

function Materials({ job, user, onChange }: SectionProps) {
  const materials = job.offers.find(({ id }) => id === job.acceptedOfferId)?.materials ?? []
  if (materials.length === 0) return null
  return <ShoppingList job={job} materials={materials} isCustomer={user.id === job.customer.id} onChange={onChange} />
}

/** After the job: post it again if it failed, or be reminded next year. */
function NextTime({ job }: { job: JobDetail }) {
  const [isSaved, setIsSaved] = useState(false)
  const { isBusy, error, submit } = useSubmit()

  function handleRepost() {
    submit(async () => {
      const { id } = await api.post<{ id: number }>(`/jobs/${job.id}/repost`)
      navigate(`/jobs/${id}`)
    })
  }

  if (job.status === 'problem' || job.status === 'cancelled') {
    return (
      <section className="card space-y-3">
        <p>Still need this done? The same text, photos and address are used again.</p>
        <button disabled={isBusy} onClick={handleRepost} className="btn-primary">Post this job again</button>
        <ErrorText message={error} />
      </section>
    )
  }
  if (job.status !== 'completed') return null
  if (isSaved) return <p className="card">Saved. You will see the reminder under <a href="#/my-jobs" className="link">My jobs</a>.</p>
  return (
    <section className="card flex flex-wrap items-center justify-between gap-3">
      <p>Does this need to be done every year?</p>
      <ActionButton
        path="/reminders"
        body={{ title: job.title, category: job.category, handymanId: job.contact?.id, dueDay: addDays(today(), 365), months: 12 }}
        onDone={() => setIsSaved(true)}
      >
        Remind me next year
      </ActionButton>
    </section>
  )
}

function Offers({ job, user, onChange }: SectionProps) {
  const isCustomer = user.id === job.customer.id
  if (!isCustomer && job.offers.length === 0) return null

  return (
    <section className="space-y-3">
      <h2 className="text-2xl">{isCustomer ? 'Offers' : 'Your offer'}</h2>
      {job.offers.length === 0 && (
        <p>
          No offers yet. You can also <a href="#/handymen" className="link">look for a handyman</a> yourself.
        </p>
      )}
      <OfferList
        jobId={job.id}
        category={job.category}
        task={job.task}
        offers={job.offers}
        urgentBonus={job.urgentBonus}
        acceptedOfferId={job.acceptedOfferId}
        isOpen={job.status === 'open'}
        canAccept={isCustomer && job.status === 'open'}
        onAccepted={onChange}
      />
    </section>
  )
}

export default JobPage
