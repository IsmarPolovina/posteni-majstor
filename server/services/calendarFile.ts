import type { Reminder } from '../../shared/types.ts'

const toIcsDay = (day: string) => day.replaceAll('-', '')
const escapeText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\s*\n\s*/g, ' ')

/**
 * A reminder in the iCalendar format, which every phone understands. The phone
 * then rings by itself, so we need no paid SMS service. The day starts at
 * midnight, so 13 days and 15 hours before means 9:00, two weeks earlier.
 */
export function toCalendarFile({ id, title, dueDay, months, handymanName }: Reminder) {
  const note = handymanName ? `Last time with ${handymanName}.` : 'Find a handyman on Pošteni Majstor.'
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Posteni Majstor//EN',
    'BEGIN:VEVENT',
    `UID:reminder-${id}@posteni-majstor`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${toIcsDay(dueDay)}`,
    `RRULE:FREQ=MONTHLY;INTERVAL=${months}`,
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(note)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(title)}`,
    'TRIGGER:-P13DT15H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
