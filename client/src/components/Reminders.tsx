import { BellRing } from 'lucide-react'
import type { Reminder } from '../../../shared/types.ts'
import { formatDay } from '../format'
import { useFetch } from '../hooks/useFetch'
import ActionButton from './ActionButton'
import Loader from './Loader'
import ReminderForm from './ReminderForm'

/** Work that repeats, like a yearly boiler service. */
function Reminders() {
  const { data, error, reload } = useFetch<Reminder[]>('/reminders')

  return (
    <section className="card space-y-4">
      <h2 className="flex items-center gap-2 text-xl"><BellRing aria-hidden className="size-5" /> Reminders</h2>
      <Loader data={data} error={error}>
        {(reminders) => (
          <>
            {reminders.length === 0 && <p>Some work comes back every year. We remind you two weeks before, while good handymen are still free.</p>}
            {reminders.length > 0 && <p className="text-sm">Add one to your phone calendar and the phone reminds you, even if you never open this site.</p>}
            <ul className="space-y-3">
              {reminders.map((reminder) => <ReminderItem key={reminder.id} reminder={reminder} onChange={reload} />)}
            </ul>
          </>
        )}
      </Loader>
      <ReminderForm onAdded={reload} />
    </section>
  )
}

function ReminderItem({ reminder, onChange }: { reminder: Reminder; onChange: () => void }) {
  const query = new URLSearchParams({ title: reminder.title, category: reminder.category })
  if (reminder.handymanId) query.set('handyman', String(reminder.handymanId))

  return (
    <li className={`flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 ${reminder.isDue ? 'bg-signal/30' : 'bg-slate-100'}`}>
      <div>
        <p className="text-ink font-bold">{reminder.isDue && 'Time for: '}{reminder.title}</p>
        <p className="text-sm">
          {formatDay(reminder.dueDay)}{reminder.handymanName && `, last time with ${reminder.handymanName}`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {reminder.isDue && (
          <>
            <a href={`#/post-job?${query}`} className="btn-primary px-3 py-2 text-sm">Post this job</a>
            <ActionButton path={`/reminders/${reminder.id}/done`} className="btn-secondary px-3 py-2 text-sm" onDone={onChange}>Done until next time</ActionButton>
          </>
        )}
        <a href={`/api/reminders/${reminder.id}/calendar`} className="btn-secondary px-3 py-2 text-sm">Add to phone calendar</a>
        <ActionButton path={`/reminders/${reminder.id}/remove`} className="link px-1 text-sm" onDone={onChange}>Remove</ActionButton>
      </div>
    </li>
  )
}

export default Reminders
