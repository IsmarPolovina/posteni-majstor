import { ShieldCheck } from 'lucide-react'
import { today } from '../../../shared/dates.ts'
import type { GuaranteeRecord, HandymanProfile } from '../../../shared/types.ts'
import Avatar from '../components/Avatar'
import DisputeWarning from '../components/DisputeWarning'
import Loader from '../components/Loader'
import MonthCalendar, { CalendarLegend } from '../components/MonthCalendar'
import RatingBars from '../components/RatingBars'
import ReviewCard from '../components/ReviewCard'
import SaveButton from '../components/SaveButton'
import WaitingList from '../components/WaitingList'
import WorkGallery from '../components/WorkGallery'
import { useAuth } from '../context/AuthContext'
import { formatDate, formatFreeDay, plural } from '../format'
import { useFetch } from '../hooks/useFetch'

function HandymanPage({ id }: { id: string }) {
  const { user } = useAuth()
  const { data, error, reload } = useFetch<HandymanProfile>(`/handymen/${id}`)

  return (
    <Loader data={data} error={error}>
      {(handyman) => (
        <div className="page max-w-5xl space-y-8">
          <section className="card space-y-6">
            <div className="flex flex-wrap items-start gap-5">
              <Avatar large id={handyman.id} name={handyman.name} />
              <div className="flex-1">
                <h1 className="text-4xl">{handyman.name}</h1>
                <p className="text-brand font-semibold">{handyman.categories.join(', ')}</p>
                <p className="text-sm text-slate-600">
                  {handyman.city}, member since {formatDate(handyman.memberSince)}
                </p>
              </div>
              {user?.role !== 'handyman' && (
                <div className="flex flex-wrap gap-3">
                  {user && <SaveButton key={String(handyman.isSaved)} handyman={handyman} onChange={reload} />}
                  <a href={`#/post-job?handyman=${handyman.id}`} className="btn-primary">
                    Ask {handyman.name.split(' ')[0]} for an offer
                  </a>
                </div>
              )}
            </div>
            <p className="max-w-prose text-lg">{handyman.bio}</p>
            <GuaranteeNote guarantee={handyman.reputation.guarantee} />
            <DisputeWarning payments={handyman.reputation.payments} />
            <div className="grid gap-8 border-t-2 border-slate-100 pt-6 md:grid-cols-[3fr_2fr]">
              <ProfileNumbers handyman={handyman} />
              <RatingBars reviews={handyman.reviews} />
            </div>
          </section>

          <Availability handyman={handyman} isOwn={user?.id === handyman.id} canWait={user?.role === 'customer'} onChange={reload} />

          <WorkGallery work={handyman.work} categories={handyman.categories} isOwn={user?.id === handyman.id} onChange={reload} />

          <h2 className="text-2xl">Reviews</h2>
          {handyman.reviews.length === 0 && (
            <p>No reviews yet. That is not a bad sign, everybody starts here.</p>
          )}
          {handyman.reviews.map((review) => (
            <ReviewCard key={review.id} review={review} canReply={user?.id === handyman.id} onReplied={reload} />
          ))}
        </div>
      )}
    </Loader>
  )
}

type AvailabilityProps = { handyman: HandymanProfile; isOwn: boolean; canWait: boolean; onChange: () => void }

function Availability({ handyman, isOwn, canWait, onChange }: AvailabilityProps) {
  return (
    <section className="card grid gap-8 md:grid-cols-2">
      <div>
        <h2 className="text-2xl">When is {handyman.name.split(' ')[0]} free?</h2>
        <p className="mt-4">Next free day</p>
        <p className="text-ink text-4xl font-extrabold">{formatFreeDay(handyman.nextFreeDay)}</p>
        <p className="mt-4 max-w-prose">
          {isOwn ? (
            <>Customers see this calendar. You can mark days off on your <a href="#/" className="link">dashboard</a>.</>
          ) : (
            'Good handymen are often booked for weeks. Post your job now and get an offer with a fixed start date.'
          )}
        </p>
        {canWait && (handyman.isWaiting || handyman.nextFreeDay > today()) && <WaitingList handyman={handyman} onChange={onChange} />}
      </div>
      <div>
        <MonthCalendar getState={(day) => (handyman.busyDays.includes(day) ? 'booked' : 'free')} />
        <CalendarLegend states={['free', 'booked']} />
      </div>
    </section>
  )
}

function GuaranteeNote({ guarantee }: { guarantee: GuaranteeRecord }) {
  const { jobs, fixed, declined, ignored } = guarantee
  if (jobs === 0) return null
  return (
    <p className={`flex gap-3 rounded-xl p-4 ${ignored > 0 ? 'bg-red-50 text-red-900' : 'bg-green-50 text-green-900'}`}>
      <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span>
        <strong>{ignored > 0 ? 'Did not always keep the guarantee.' : 'Repairs own mistakes for free.'}</strong> Guarantee on {plural(jobs, 'job')}.
        {fixed + declined + ignored > 0 && ` Asked to come back: ${fixed} fixed, ${declined} declined, ${ignored} ignored.`}
      </span>
    </p>
  )
}

function ProfileNumbers({ handyman }: { handyman: HandymanProfile }) {
  const { score, priceHonesty, completedJobs, problemJobs, raisedPriceJobs, payments, reliability } = handyman.reputation
  const numbers = [
    { label: 'Score', value: score?.toFixed(1) ?? 'None yet', isBad: score !== null && score < 3 },
    { label: 'Kept the agreed price', value: priceHonesty === null ? 'No data' : `${priceHonesty}%`, isBad: priceHonesty !== null && priceHonesty < 80 },
    { label: 'Jobs completed', value: completedJobs, isBad: false },
    { label: 'Did not show up', value: reliability.noShows, isBad: reliability.noShows > 0 },
    { label: 'Cancelled a booking', value: reliability.cancelled, isBad: reliability.cancelledLate > 0 },
    { label: 'Other problems', value: problemJobs, isBad: problemJobs > 0 },
    { label: 'Disputed payments', value: payments.disputed, isBad: payments.hasPattern },
    { label: 'Raised a price, approved', value: raisedPriceJobs, isBad: false },
  ]

  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
      {numbers.map(({ label, value, isBad }) => (
        <div key={label} className="flex flex-col-reverse justify-end">
          <dt className="text-sm text-slate-600">{label}</dt>
          <dd className={`text-3xl font-extrabold tabular-nums ${isBad ? 'text-red-700' : 'text-ink'}`}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export default HandymanPage
