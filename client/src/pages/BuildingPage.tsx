import { useState, type FormEvent } from 'react'
import { CATEGORIES, CITY_NAMES, type Category, type City } from '../../../shared/constants.ts'
import type { Building, BuildingIssue, CurrentUser } from '../../../shared/types.ts'
import { api } from '../api'
import ActionButton from '../components/ActionButton'
import CategoryIcon from '../components/CategoryIcon'
import Field from '../components/Field'
import Loader, { ErrorText } from '../components/Loader'
import Select from '../components/Select'
import { formatDate, formatDay, formatPrice, plural } from '../format'
import { useFetch } from '../hooks/useFetch'
import { useSubmit } from '../hooks/useSubmit'

const REFRESH_MS = 10_000

const STATUS = {
  reported: { label: 'Nobody posted a job yet', color: 'bg-slate-200 text-slate-800' },
  looking: { label: 'Looking for a handyman', color: 'bg-signal text-ink' },
  agreed: { label: 'Handyman found', color: 'bg-brand text-white' },
  fixed: { label: 'Fixed', color: 'bg-green-700 text-white' },
}

/** Neighbours collect the problems of their building and share the price. */
function BuildingPage({ user }: { user: CurrentUser }) {
  const { data, error, reload } = useFetch<{ building: Building | null }>('/building', REFRESH_MS)
  return (
    <div className="page max-w-3xl space-y-6">
      <Loader data={data} error={error}>
        {({ building }) => (building ? <Group building={building} onChange={reload} /> : <JoinOrCreate user={user} onDone={reload} />)}
      </Loader>
    </div>
  )
}

function JoinOrCreate({ user, onDone }: { user: CurrentUser; onDone: () => void }) {
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [city, setCity] = useState<City | ''>(user.city)
  const { isBusy, error, submit } = useSubmit()

  function send(event: FormEvent, path: string, body: object) {
    event.preventDefault()
    submit(async () => {
      await api.post(path, body)
      onDone()
    })
  }

  return (
    <>
      <div>
        <h1 className="text-4xl">My building</h1>
        <p className="mt-2 max-w-prose text-lg">Broken intercom or a dark stairwell? Report it once, let neighbours join in, and split the price.</p>
      </div>
      <ErrorText message={error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <form onSubmit={(event) => send(event, '/building/join', { code: code.trim() })} className="card space-y-4">
          <h2 className="text-xl">Join your neighbours</h2>
          <Field label="Invite code" hint="Ask a neighbour or look at the notice board.">
            <input value={code} onChange={(e) => setCode(e.target.value)} minLength={8} maxLength={8} required autoComplete="off" className="field uppercase" />
          </Field>
          <button disabled={isBusy} className="btn-primary">Join</button>
        </form>
        <form onSubmit={(event) => send(event, '/building', { name, city })} className="card space-y-4">
          <h2 className="text-xl">Start a new group</h2>
          <Field label="Building">
            <input value={name} onChange={(e) => setName(e.target.value)} minLength={3} maxLength={80} required placeholder="Street and number" className="field" />
          </Field>
          <Field label="City">
            <Select value={city} options={CITY_NAMES} onChange={setCity} placeholder="Choose a city" required />
          </Field>
          <button disabled={isBusy} className="btn-secondary">Create group</button>
        </form>
      </div>
    </>
  )
}

function Group({ building, onChange }: { building: Building; onChange: () => void }) {
  return (
    <>
      <section className="bg-ink rounded-3xl p-6 text-white sm:p-8">
        <h1 className="text-4xl text-white">{building.name}</h1>
        <p className="mt-1 text-white/85">{building.city}, {plural(building.members.length, 'neighbour')}: {building.members.join(', ')}</p>
        <p className="mt-5 text-white/85">Invite code for the notice board</p>
        <p className="text-signal text-3xl font-extrabold tracking-widest">{building.code}</p>
      </section>
      <IssueForm onAdded={onChange} />
      <h2 className="text-2xl">Problems in the building</h2>
      {building.issues.length === 0 && <p>Nothing reported. Good building!</p>}
      {building.issues.map((issue) => <IssueCard key={issue.id} issue={issue} onChange={onChange} />)}
      <ActionButton path="/building/leave" className="link text-sm" onDone={onChange}>Leave this building</ActionButton>
    </>
  )
}

function IssueForm({ onAdded }: { onAdded: () => void }) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<Category | ''>('')
  const [description, setDescription] = useState('')
  const { isBusy, error, submit } = useSubmit()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      await api.post('/building/issues', { title, category, description })
      setTitle('')
      setDescription('')
      onAdded()
    })
  }

  return (
    <details className="card">
      <summary className="text-ink text-lg font-bold">Report a problem</summary>
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Problem">
            <input value={title} onChange={(e) => setTitle(e.target.value)} minLength={5} maxLength={100} required placeholder="The intercom does not work" className="field" />
          </Field>
          <Field label="Service">
            <Select value={category} options={CATEGORIES} onChange={setCategory} placeholder="Choose a service" required />
          </Field>
        </div>
        <Field label="Description">
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} minLength={20} maxLength={1000} rows={3} required className="field" />
        </Field>
        <ErrorText message={error} />
        <button disabled={isBusy} className="btn-primary">Tell the neighbours</button>
      </form>
    </details>
  )
}

function IssueCard({ issue, onChange }: { issue: BuildingIssue; onChange: () => void }) {
  const status = STATUS[issue.status]
  const canChange = issue.status === 'reported' || issue.status === 'looking'

  return (
    <article className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg"><CategoryIcon category={issue.category} /> {issue.title}</h3>
        <span className={`rounded-lg px-2.5 py-0.5 text-sm font-bold ${status.color}`}>{status.label}</span>
      </div>
      <p>{issue.description}</p>
      <p className="text-sm text-slate-600">
        {issue.authorName}, {formatDate(issue.createdAt)}. <strong>{plural(issue.supporters, 'household')} affected</strong>
      </p>
      {issue.price !== null && (
        <p className="bg-brand-soft text-ink rounded-xl px-4 py-3">
          Price {formatPrice(issue.price)}, <strong>{formatPrice(issue.pricePerPerson!)} per household</strong>
          {issue.status === 'agreed' && issue.startDate && `. Work starts ${formatDay(issue.startDate)}`}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-3">
        {canChange && (
          <ActionButton path={`/building/issues/${issue.id}/support`} body={{ isSupporting: !issue.isSupporting }} onDone={onChange}>
            {issue.isSupporting ? 'This does not affect me' : 'I have this too, I share the price'}
          </ActionButton>
        )}
        {issue.status === 'reported' && <a href={`#/post-job?issue=${issue.id}`} className="btn-primary">Find a handyman</a>}
        {issue.status === 'reported' && issue.isMine && (
          <ActionButton path={`/building/issues/${issue.id}/solve`} onDone={onChange}>Already solved</ActionButton>
        )}
        {issue.jobId && <a href={`#/jobs/${issue.jobId}`} className="btn-secondary">Open my job</a>}
      </div>
    </article>
  )
}

export default BuildingPage
