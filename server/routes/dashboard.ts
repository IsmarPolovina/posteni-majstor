// Private data of the logged-in handyman: calendar and earnings.
import { Router } from 'express'
import type { MyCalendar } from '../../shared/types.ts'
import { requireUser } from '../auth.ts'
import { HttpError } from '../errors.ts'
import { findNextFreeDay, listBookings, listBusyDays, listDaysOff, setDayOff } from '../services/calendar.ts'
import { listEarnings } from '../services/earnings.ts'
import { countWaiting } from '../services/saved.ts'
import { asBody, readDay } from '../validate.ts'

export const dashboardRoutes = Router()

dashboardRoutes.get('/earnings', (req, res) => {
  res.json(listEarnings(requireUser(req, 'handyman').id))
})

dashboardRoutes.get('/calendar', (req, res) => {
  const { id } = requireUser(req, 'handyman')
  const calendar: MyCalendar = {
    bookings: listBookings(id),
    daysOff: listDaysOff(id),
    busyDays: listBusyDays(id),
    nextFreeDay: findNextFreeDay(listBusyDays(id)),
    waitingCustomers: countWaiting(id),
  }
  res.json(calendar)
})

dashboardRoutes.post('/calendar/days-off', (req, res) => {
  const { id } = requireUser(req, 'handyman')
  const body = asBody(req.body)
  const day = readDay(body, 'day', 'Day')
  if (typeof body.isOff !== 'boolean') throw new HttpError(400, 'Say whether the day is off or not')
  setDayOff(id, day, body.isOff)
  res.status(204).end()
})
