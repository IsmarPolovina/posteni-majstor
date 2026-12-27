import { useState, type FormEvent } from 'react'
import { CATEGORIES, CITY_NAMES, MAX_PHOTOS, MAX_URGENT_BONUS, TASKS, type Category, type City } from '../../../shared/constants.ts'
import type { Address, Building, HandymanProfile } from '../../../shared/types.ts'
import { api } from '../api'
import AddressFields from '../components/AddressFields'
import Field from '../components/Field'
import Loader, { ErrorText } from '../components/Loader'
import PhotoPicker, { type PickedPhoto } from '../components/PhotoPicker'
import PriceHint from '../components/PriceHint'
import Select from '../components/Select'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'
import { navigate } from '../hooks/useRoute'
import { useSubmit } from '../hooks/useSubmit'

const OTHER_TASK = 'Something else'

type PostJobPageProps = {
  /** Set when the customer came from a handyman's profile or a reminder. */
  handymanId: string | null
  /** Set when a neighbour posts a problem of the building. */
  issueId: string | null
  initialTitle: string
  initialCategory: Category | ''
}

function PostJobPage(props: PostJobPageProps) {
  const { user } = useAuth()
  if (user?.role !== 'customer') return <p className="page">Only customer accounts can post jobs.</p>
  return props.issueId ? <IssueJob {...props} /> : <JobForm {...props} />
}

/** Loads the problem first, so the form can start with its text. */
function IssueJob(props: PostJobPageProps) {
  const { data, error } = useFetch<{ building: Building | null }>('/building')
  return (
    <Loader data={data} error={error}>
      {({ building }) => {
        const issue = building?.issues.find(({ id }) => String(id) === props.issueId)
        if (!issue) return <p className="page">This problem is not in your building.</p>
        return <JobForm {...props} initialTitle={issue.title} initialCategory={issue.category} initialDescription={issue.description} />
      }}
    </Loader>
  )
}

function JobForm({ handymanId, issueId, initialTitle, initialCategory, initialDescription = '' }: PostJobPageProps & { initialDescription?: string }) {
  const { user } = useAuth()
  const { isBusy, error, submit } = useSubmit()
  const [category, setCategory] = useState<Category | ''>(initialCategory)
  const [task, setTask] = useState('')
  const [city, setCity] = useState<City | ''>(user?.city ?? '')
  const [address, setAddress] = useState<Address>(user?.address ?? { street: '', floor: '', apartment: '', note: '' })
  const [isUrgent, setIsUrgent] = useState(false)
  const [bonus, setBonus] = useState('20')
  const [title, setTitle] = useState(initialTitle)
  const [description, setDescription] = useState(initialDescription)
  const [photos, setPhotos] = useState<PickedPhoto[]>([])
  // Set once the job exists, so a failed photo upload never posts it twice.
  const [jobId, setJobId] = useState<number | null>(null)

  function changeCategory(next: Category | '') {
    setCategory(next)
    setTask('')
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      const invitedHandymanId = handymanId ? Number(handymanId) : null
      let id = jobId
      if (id === null) {
        const urgentBonus = isUrgent ? Number(bonus) : null
        const job = await api.post<{ id: number }>('/jobs', {
          category, task: task === OTHER_TASK ? '' : task, city, title, description, address, urgentBonus, invitedHandymanId,
          issueId: issueId ? Number(issueId) : null,
        })
        id = job.id
        setJobId(id)
      }
      for (const photo of photos) {
        await api.post(`/jobs/${id}/photos`, photo.blob)
        setPhotos((current) => current.filter((item) => item !== photo))
      }
      navigate(`/jobs/${id}`)
    })
  }

  return (
    <div className="page">
    <form onSubmit={handleSubmit} className="card mx-auto max-w-2xl space-y-5">
      <h1 className="text-3xl">What needs to be done?</h1>
      {issueId && <p className="bg-brand-soft rounded-lg px-4 py-3">You post this for your building. Neighbours see the price and their share, but not your phone number.</p>}
      {handymanId && <InvitedNote handymanId={handymanId} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Service" hint="Not sure? Choose Other and describe it.">
          <Select value={category} options={CATEGORIES} onChange={changeCategory} placeholder="Choose a service" required />
        </Field>
        <Field label="City">
          <Select value={city} options={CITY_NAMES} onChange={setCity} placeholder="Choose a city" required />
        </Field>
      </div>
      {category && TASKS[category].length > 0 && (
        <Field label="What exactly?" hint="Then we compare the price with the same kind of work.">
          <Select value={task} options={[...TASKS[category], OTHER_TASK]} onChange={setTask} placeholder="Choose the closest one" required />
        </Field>
      )}
      {category && <PriceHint category={category} task={task === OTHER_TASK ? null : task} />}
      <Field label="Title">
        <input value={title} onChange={(e) => setTitle(e.target.value)} minLength={5} maxLength={100} required placeholder="Water under the bathroom sink" className="field" />
      </Field>
      <Field label="Description" hint="Handymen can read this before you choose one, so leave out your phone number.">
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} minLength={20} maxLength={2000} rows={5} required placeholder="What is wrong, since when, and when are you at home?" className="field" />
      </Field>
      <div className="space-y-4 rounded-xl border-2 border-slate-200 p-4 has-checked:border-red-700">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={isUrgent} onChange={(e) => setIsUrgent(e.target.checked)} className="mt-1 size-5 accent-red-700" />
          <span>
            <strong className="text-ink">This is urgent</strong>
            <span className="block text-sm">The work has to start today or tomorrow. Handymen see your job near the top.</span>
          </span>
        </label>
        {isUrgent && (
          <Field label="Extra for a quick start, in KM" hint="Added to every offer, so you see the full price before you accept. You can also write 0.">
            <input type="number" min={0} max={MAX_URGENT_BONUS} step={1} value={bonus} onChange={(e) => setBonus(e.target.value)} required className="field max-w-40" />
          </Field>
        )}
      </div>
      <AddressFields address={address} onChange={setAddress} />
      <div>
        <p className="text-ink font-semibold">Photos</p>
        <p className="mb-3 text-sm text-slate-600">
          Show what needs fixing, or an example of what you want made. Handymen can then give a better price. Up to {MAX_PHOTOS}.
        </p>
        <PhotoPicker label="Add photos" photos={photos} max={MAX_PHOTOS} onChange={setPhotos} />
      </div>
      <ErrorText message={error} />
      {jobId !== null && error && (
        <p>Your job is posted, only some photos are missing. <a href={`#/jobs/${jobId}`} className="link">Continue without them</a></p>
      )}
      <button disabled={isBusy} className="btn-primary">{jobId === null ? 'Post job' : 'Send the photos again'}</button>
    </form>
    </div>
  )
}

function InvitedNote({ handymanId }: { handymanId: string }) {
  const { data } = useFetch<HandymanProfile>(`/handymen/${handymanId}`)
  if (!data) return null
  return (
    <p className="rounded-lg bg-brand-soft px-4 py-3">
      <strong>{data.name}</strong> will see this first. Others can send offers too, so you can compare.
    </p>
  )
}

export default PostJobPage
