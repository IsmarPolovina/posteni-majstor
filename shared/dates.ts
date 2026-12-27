// Calendar days are plain text like "2026-12-31". That avoids time zone bugs,
// and text in this format sorts in the right order by itself.

const DAY_MS = 24 * 60 * 60 * 1000

/** Turns a moment into the calendar day it is in Bosnia. */
export function toDay(moment: Date | string): string {
  return new Date(moment).toLocaleDateString('sv-SE', { timeZone: 'Europe/Sarajevo' })
}

export function today(): string {
  return toDay(new Date())
}

export function addDays(day: string, count: number): string {
  return new Date(Date.parse(day) + count * DAY_MS).toISOString().slice(0, 10)
}

/** All days of a job: listDays("2026-12-30", 3) gives 30, 31 December and 1 January. */
export function listDays(firstDay: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addDays(firstDay, index))
}

export function addMonths(day: string, count: number): string {
  const date = new Date(day)
  date.setUTCMonth(date.getUTCMonth() + count)
  return date.toISOString().slice(0, 10)
}
