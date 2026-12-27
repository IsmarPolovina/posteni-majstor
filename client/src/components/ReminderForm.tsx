import { useState, type FormEvent } from 'react'
import { CATEGORIES, REPEAT_MONTHS, type Category, type RepeatMonths } from '../../../shared/constants.ts'
import { addDays, today } from '../../../shared/dates.ts'
import { api } from '../api'
import { useSubmit } from '../hooks/useSubmit'
import Field from './Field'
import { ErrorText } from './Loader'
import Select from './Select'

const REPEAT_LABELS: Record<RepeatMonths, string> = { 6: 'Every 6 months', 12: 'Every year', 24: 'Every 2 years' }

// Common work and the best day of the year to think about it.
const IDEAS: { title: string; category: Category; day: string }[] = [
  { title: 'AC cleaning before summer', category: 'Appliance repair', day: '05-01' },
  { title: 'Boiler service', category: 'Heating', day: '09-01' },
  { title: 'Chimney cleaning', category: 'Heating', day: '09-15' },
  { title: 'Clean the gutters', category: 'Roofing', day: '11-01' },
]

function nextDate(day: string) {
  const year = Number(today().slice(0, 4))
  const thisYear = `${year}-${day}`
  return thisYear >= today() ? thisYear : `${year + 1}-${day}`
}

function ReminderForm({ onAdded }: { onAdded: () => void }) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<Category | ''>('')
  const [dueDay, setDueDay] = useState('')
  const [months, setMonths] = useState<RepeatMonths>(12)
  const { isBusy, error, submit } = useSubmit()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      await api.post('/reminders', { title, category, dueDay, months })
      setTitle('')
      setDueDay('')
      onAdded()
    })
  }

  return (
    <details>
      <summary className="link">Add a reminder</summary>
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {IDEAS.map((idea) => (
            <button
              key={idea.title}
              type="button"
              onClick={() => {
                setTitle(idea.title)
                setCategory(idea.category)
                setDueDay(nextDate(idea.day))
              }}
              className="btn-secondary px-3 py-2 text-sm"
            >
              {idea.title}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="What?">
            <input value={title} onChange={(e) => setTitle(e.target.value)} minLength={5} maxLength={100} required className="field" />
          </Field>
          <Field label="Service">
            <Select value={category} options={CATEGORIES} onChange={setCategory} placeholder="Choose a service" required />
          </Field>
          <Field label="Next time">
            <input type="date" value={dueDay} min={today()} max={addDays(today(), 365)} onChange={(e) => setDueDay(e.target.value)} required className="field" />
          </Field>
          <Field label="How often?">
            <select value={months} onChange={(e) => setMonths(Number(e.target.value) as RepeatMonths)} className="field">
              {REPEAT_MONTHS.map((item) => <option key={item} value={item}>{REPEAT_LABELS[item]}</option>)}
            </select>
          </Field>
        </div>
        <ErrorText message={error} />
        <button disabled={isBusy} className="btn-primary">Save reminder</button>
      </form>
    </details>
  )
}

export default ReminderForm
