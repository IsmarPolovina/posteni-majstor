import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { addDays, listDays, today } from '../../../shared/dates.ts'
import { formatDay, formatMonth } from '../format'

export type DayState = 'free' | 'booked' | 'off' | 'selected'

type MonthCalendarProps = {
  getState: (day: string) => DayState
  /** Without onPick the calendar is only for reading. */
  onPick?: (day: string) => void
  startDay?: string
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const STYLES: Record<DayState, string> = {
  free: 'bg-green-100 text-green-900',
  booked: 'bg-ink text-white',
  off: 'bg-slate-200 text-slate-700 line-through',
  selected: 'bg-signal text-ink ring-2 ring-ink',
}

const LABELS: Record<DayState, string> = { free: 'free', booked: 'booked', off: 'day off', selected: 'selected' }

function MonthCalendar({ getState, onPick, startDay = today() }: MonthCalendarProps) {
  const [month, setMonth] = useState(startDay.slice(0, 7)) // for example "2026-12"
  const firstDay = `${month}-01`
  const nextMonth = addDays(firstDay, 31).slice(0, 7)
  const previousMonth = addDays(firstDay, -1).slice(0, 7)
  const days = listDays(firstDay, 31).filter((day) => day.startsWith(month))
  // getUTCDay starts with Sunday, our weeks start with Monday.
  const emptyCells = (new Date(firstDay).getUTCDay() + 6) % 7

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <MonthButton label="Previous month" isDisabled={month <= today().slice(0, 7)} onClick={() => setMonth(previousMonth)}>
          <ChevronLeft aria-hidden className="size-5" />
        </MonthButton>
        <p aria-live="polite" className="text-ink font-bold">{formatMonth(firstDay)}</p>
        <MonthButton label="Next month" onClick={() => setMonth(nextMonth)}>
          <ChevronRight aria-hidden className="size-5" />
        </MonthButton>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-sm tabular-nums">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="pb-1 text-xs font-semibold text-slate-600">{weekday}</span>
        ))}
        {days.map((day, index) => {
          const state = getState(day)
          const isPast = day < today()
          const cell = {
            style: index === 0 ? { gridColumnStart: emptyCells + 1 } : undefined,
            className: `grid aspect-square place-items-center rounded-lg font-semibold ${
              isPast ? 'text-slate-400' : STYLES[state]
            } ${day === today() ? 'underline decoration-2 underline-offset-4' : ''}`,
            'aria-label': `${formatDay(day)}, ${isPast ? 'past' : LABELS[state]}`,
          }
          const number = Number(day.slice(8))
          return onPick && !isPast ? (
            <button key={day} type="button" onClick={() => onPick(day)} {...cell}>{number}</button>
          ) : (
            <span key={day} role="img" {...cell}>{number}</span>
          )
        })}
      </div>
    </div>
  )
}

type MonthButtonProps = { label: string; isDisabled?: boolean; onClick: () => void; children: ReactNode }

function MonthButton({ label, isDisabled, onClick, children }: MonthButtonProps) {
  return (
    <button type="button" aria-label={label} disabled={isDisabled} onClick={onClick} className="rounded-lg p-2 hover:bg-slate-100">
      {children}
    </button>
  )
}

export function CalendarLegend({ states }: { states: DayState[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {states.map((state) => (
        <li key={state} className="flex items-center gap-2">
          <span aria-hidden className={`size-4 rounded ${STYLES[state]}`} />
          {LABELS[state][0].toUpperCase() + LABELS[state].slice(1)}
        </li>
      ))}
    </ul>
  )
}

export default MonthCalendar
