import { useState, type FormEvent } from 'react'
import { GUARANTEE_MONTHS, MAX_JOB_DAYS, type Category } from '../../../shared/constants.ts'
import { addDays, listDays, today } from '../../../shared/dates.ts'
import type { MyCalendar, Offer } from '../../../shared/types.ts'
import { api } from '../api'
import { formatDayRange, formatPrice } from '../format'
import { useFetch } from '../hooks/useFetch'
import { useSubmit } from '../hooks/useSubmit'
import Field from './Field'
import Loader, { ErrorText } from './Loader'
import MaterialsFields, { type MaterialRow } from './MaterialsFields'
import MonthCalendar, { CalendarLegend, type DayState } from './MonthCalendar'
import PriceHint from './PriceHint'

type OfferFormProps = {
  jobId: number
  category: Category
  task: string | null
  urgentBonus: number | null
  /** Set when the handyman changes an offer that was already sent. */
  oldOffer?: Offer
  onSent: () => void
}

function OfferForm(props: OfferFormProps) {
  const { data, error } = useFetch<MyCalendar>('/dashboard/calendar')
  return (
    <Loader data={data} error={error}>
      {(calendar) => <OfferFields {...props} calendar={calendar} />}
    </Loader>
  )
}

function OfferFields({ jobId, category, task, urgentBonus, oldOffer, onSent, calendar }: OfferFormProps & { calendar: MyCalendar }) {
  const bonus = urgentBonus ?? 0
  const [price, setPrice] = useState(oldOffer ? String(oldOffer.price - bonus) : '')
  const [message, setMessage] = useState(oldOffer?.message ?? '')
  const [startDate, setStartDate] = useState(oldOffer?.isStillFree ? oldOffer.startDate : calendar.nextFreeDay)
  const [days, setDays] = useState(String(oldOffer?.days ?? 1))
  const [materials, setMaterials] = useState<MaterialRow[]>(oldOffer?.materials.map(({ name, price }) => ({ name, price: String(price) })) ?? [])
  const [guaranteeMonths, setGuaranteeMonths] = useState(oldOffer?.guaranteeMonths ?? 0)
  const { isBusy, error, submit } = useSubmit()
  const materialsPrice = materials.reduce((sum, material) => sum + Number(material.price), 0)

  const dayCount = Math.min(Math.max(Math.floor(Number(days)) || 1, 1), MAX_JOB_DAYS)
  const selectedDays = listDays(startDate, dayCount)
  const isTooLate = urgentBonus !== null && startDate > addDays(today(), 1)
  const hasConflict = selectedDays.some((day) => calendar.busyDays.includes(day))

  function getState(day: string): DayState {
    if (calendar.busyDays.includes(day)) return 'booked'
    return selectedDays.includes(day) ? 'selected' : 'free'
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      await api.post(`/jobs/${jobId}/offers`, {
        price: Number(price),
        startDate,
        days: dayCount,
        message,
        guaranteeMonths,
        materials: materials.map((material) => ({ name: material.name, price: Number(material.price) })),
      })
      onSent()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-5">
      <h2 className="text-2xl">{oldOffer ? 'Change your offer' : 'Send an offer'}</h2>
      <PriceHint category={category} task={task} />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <Field label={bonus > 0 ? 'Price for the work in KM, without the extra' : 'Price for the work in KM'} hint="Your profile shows how often you keep this price, so include travel. List materials below.">
            <input type="number" min={1} max={100000} step={1} value={price} onChange={(e) => setPrice(e.target.value)} required className="field" />
          </Field>
          <MaterialsFields rows={materials} onChange={setMaterials} />
          {(bonus > 0 || materialsPrice > 0) && (
            <p className="bg-brand-soft text-ink rounded-xl px-4 py-3">
              {bonus > 0 && `The customer adds ${formatPrice(bonus)} for a quick start. `}
              Full price: <strong>{formatPrice(Number(price) + bonus + materialsPrice)}</strong>
            </p>
          )}
          <Field label="Guarantee" hint="If something breaks because of your mistake, you fix it for free. Customers see this as a badge.">
            <select value={guaranteeMonths} onChange={(e) => setGuaranteeMonths(Number(e.target.value))} className="field">
              {GUARANTEE_MONTHS.map((months) => <option key={months} value={months}>{months === 0 ? 'No guarantee' : `${months} months`}</option>)}
            </select>
          </Field>
          <Field label="How many days will it take?">
            <input type="number" min={1} max={MAX_JOB_DAYS} step={1} value={days} onChange={(e) => setDays(e.target.value)} required className="field" />
          </Field>
          <Field label="Message">
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} minLength={10} maxLength={1000} rows={3} required placeholder="What is included?" className="field" />
          </Field>
        </div>
        <div>
          <p className="text-ink mb-1 font-semibold">Click the day you can start</p>
          <p aria-live="polite" className="mb-3">Your plan: <strong className="text-ink">{formatDayRange(startDate, dayCount)}</strong></p>
          <MonthCalendar key={calendar.nextFreeDay} startDay={startDate} getState={getState} onPick={setStartDate} />
          <CalendarLegend states={['free', 'booked', 'selected']} />
        </div>
      </div>
      {hasConflict && <ErrorText message="You are not free on all of these days. Choose another start or fewer days." />}
      {isTooLate && <ErrorText message="This job is urgent. The work has to start today or tomorrow." />}
      <ErrorText message={error} />
      <button disabled={isBusy || hasConflict || isTooLate} className="btn-primary">{oldOffer ? 'Send the new offer' : 'Send offer'}</button>
    </form>
  )
}

export default OfferForm
