import { listDays } from '../../../shared/dates.ts'
import type { MyCalendar as CalendarData } from '../../../shared/types.ts'
import { api } from '../api'
import { formatDayRange } from '../format'
import { navigate } from '../hooks/useRoute'
import { useSubmit } from '../hooks/useSubmit'
import { ErrorText } from './Loader'
import MonthCalendar, { CalendarLegend, type DayState } from './MonthCalendar'

type MyCalendarProps = {
  calendar: CalendarData
  onChange: () => void
}

/** The handyman's own calendar: shows jobs and lets them mark days off. */
function MyCalendar({ calendar, onChange }: MyCalendarProps) {
  const { error, submit } = useSubmit()

  function findBooking(day: string) {
    return calendar.bookings.find(({ startDate, days }) => listDays(startDate, days).includes(day))
  }

  function getState(day: string): DayState {
    if (findBooking(day)) return 'booked'
    return calendar.daysOff.includes(day) ? 'off' : 'free'
  }

  function handlePick(day: string) {
    const booking = findBooking(day)
    if (booking) return navigate(`/jobs/${booking.jobId}`)
    submit(async () => {
      await api.post('/dashboard/calendar/days-off', { day, isOff: !calendar.daysOff.includes(day) })
      onChange()
    })
  }

  return (
    <section className="card grid gap-8 md:grid-cols-2">
      <div>
        <h2 className="mb-4 text-2xl">My calendar</h2>
        <MonthCalendar getState={getState} onPick={handlePick} />
        <CalendarLegend states={['free', 'booked', 'off']} />
        <p className="mt-3 text-sm">Click a free day to take it off, or a booked day to open the job.</p>
        <ErrorText message={error} />
      </div>
      <div>
        <h3 className="mb-4 text-xl">Coming up</h3>
        {calendar.bookings.length === 0 && <p>No booked jobs. <a href="#/jobs" className="link">Browse open jobs</a></p>}
        <ul className="divide-y-2 divide-slate-100">
          {calendar.bookings.map((booking) => (
            <li key={booking.jobId}>
              <a href={`#/jobs/${booking.jobId}`} className="block rounded-lg px-2 py-3 hover:bg-slate-50">
                <span className="text-ink block font-bold">{booking.title}</span>
                {formatDayRange(booking.startDate, booking.days)}, {booking.city}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default MyCalendar
