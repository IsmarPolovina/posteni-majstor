import { addDays, today } from '../../shared/dates.ts'
import type { JobStatus } from '../../shared/types.ts'

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Calendar days have no time zone, so they are always read as UTC.
function formatUtc(day: string, options: Intl.DateTimeFormatOptions) {
  return new Date(day).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' })
}

export function formatDay(day: string) {
  return formatUtc(day, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatMonth(day: string) {
  return formatUtc(day, { month: 'long', year: 'numeric' })
}

/** "4 Jan 2027" for one day, "4 Jan to 8 Jan 2027" for more. */
export function formatDayRange(startDate: string, days: number) {
  if (days === 1) return formatDay(startDate)
  return `${formatUtc(startDate, { day: 'numeric', month: 'short' })} to ${formatDay(addDays(startDate, days - 1))}`
}

export function formatFreeDay(day: string) {
  if (day === today()) return 'Today'
  if (day === addDays(today(), 1)) return 'Tomorrow'
  return formatUtc(day, { day: 'numeric', month: 'short' })
}

export function formatPrice(price: number) {
  return `${price.toLocaleString('en-GB')} KM`
}

export function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

export const STATUS_LABELS: Record<JobStatus, string> = {
  open: 'Open for offers',
  in_progress: 'In progress',
  completed: 'Completed',
  problem: 'Problem reported',
  cancelled: 'Cancelled',
}
