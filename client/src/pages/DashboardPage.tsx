import { today } from '../../../shared/dates.ts'
import type { CurrentUser, Earning, MyCalendar as CalendarData } from '../../../shared/types.ts'
import EarningsChart from '../components/EarningsChart'
import Loader from '../components/Loader'
import MyCalendar from '../components/MyCalendar'
import { formatFreeDay, formatPrice, plural } from '../format'
import { useFetch } from '../hooks/useFetch'

/** The start page of a handyman: money, calendar and what comes next. */
function DashboardPage({ user }: { user: CurrentUser }) {
  const earnings = useFetch<Earning[]>('/dashboard/earnings')
  const calendar = useFetch<CalendarData>('/dashboard/calendar')

  return (
    <div className="page max-w-5xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">Hello, {user.name.split(' ')[0]}</h1>
        <div className="flex flex-wrap gap-3">
          <a href={`#/handymen/${user.id}`} className="btn-secondary">My public profile</a>
          <a href="#/jobs" className="btn-primary">Find new jobs</a>
        </div>
      </div>
      {calendar.data && calendar.data.waitingCustomers > 0 && (
        <p className="bg-brand-soft text-ink rounded-2xl p-4">
          <strong>{plural(calendar.data.waitingCustomers, 'customer')} waiting for an earlier day.</strong> They are told when you finish a job early or remove a day off.
        </p>
      )}
      {earnings.data && calendar.data && <KeyNumbers earnings={earnings.data} calendar={calendar.data} />}
      <Loader data={earnings.data} error={earnings.error}>
        {(data) => <EarningsChart earnings={data} />}
      </Loader>
      <Loader data={calendar.data} error={calendar.error}>
        {(data) => <MyCalendar calendar={data} onChange={calendar.reload} />}
      </Loader>
    </div>
  )
}

function KeyNumbers({ earnings, calendar }: { earnings: Earning[]; calendar: CalendarData }) {
  const thisMonth = earnings.filter(({ day }) => day.startsWith(today().slice(0, 7)))
  const total = (items: Earning[]) => items.reduce((sum, { amount }) => sum + amount, 0)
  const average = earnings.length > 0 ? Math.round(total(earnings) / earnings.length) : 0
  const numbers = [
    { label: 'Earned this month', value: formatPrice(total(thisMonth)) },
    { label: 'Average per job', value: formatPrice(average) },
    { label: 'Booked jobs', value: calendar.bookings.length },
    { label: 'Next free day', value: formatFreeDay(calendar.nextFreeDay) },
  ]

  return (
    <dl className="bg-ink grid grid-cols-2 gap-x-6 gap-y-5 rounded-3xl p-6 text-white sm:p-8 md:grid-cols-4">
      {numbers.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse justify-end">
          <dt className="text-white/85">{label}</dt>
          <dd className="text-signal text-3xl font-extrabold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export default DashboardPage
