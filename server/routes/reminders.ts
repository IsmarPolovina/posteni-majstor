import { Router } from 'express'
import { CATEGORIES, REPEAT_MONTHS } from '../../shared/constants.ts'
import { requireUser } from '../auth.ts'
import { HttpError } from '../errors.ts'
import { toCalendarFile } from '../services/calendarFile.ts'
import { addReminder, findReminder, finishReminder, listReminders, removeReminder } from '../services/reminders.ts'
import { asBody, readChoice, readDay, readId, readText } from '../validate.ts'

export const reminderRoutes = Router()

reminderRoutes.get('/', (req, res) => {
  res.json(listReminders(requireUser(req, 'customer').id))
})

reminderRoutes.post('/', (req, res) => {
  const { id } = requireUser(req, 'customer')
  const body = asBody(req.body)
  const months = REPEAT_MONTHS.find((item) => item === body.months)
  if (!months) throw new HttpError(400, 'Choose how often this repeats')
  addReminder(id, {
    title: readText(body, 'title', 'Title', 5, 100),
    category: readChoice(body.category, CATEGORIES, 'service'),
    dueDay: readDay(body, 'dueDay', 'Date'),
    months,
    handymanId: body.handymanId ? readId(body.handymanId) : null,
  })
  res.status(201).end()
})

// Opens the calendar app of the phone.
reminderRoutes.get('/:id/calendar', (req, res) => {
  const reminder = findReminder(requireUser(req, 'customer').id, readId(req.params.id))
  res.attachment('reminder.ics').type('text/calendar').send(toCalendarFile(reminder))
})

reminderRoutes.post('/:id/done', (req, res) => {
  finishReminder(requireUser(req, 'customer').id, readId(req.params.id))
  res.status(204).end()
})

reminderRoutes.post('/:id/remove', (req, res) => {
  removeReminder(requireUser(req, 'customer').id, readId(req.params.id))
  res.status(204).end()
})
