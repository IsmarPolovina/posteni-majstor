import { useState } from 'react'
import { CATEGORIES, CITY_NAMES, type Category, type City } from '../../../shared/constants.ts'
import type { JobSummary } from '../../../shared/types.ts'
import Field from '../components/Field'
import JobCard from '../components/JobCard'
import Loader from '../components/Loader'
import Select from '../components/Select'
import { useFetch } from '../hooks/useFetch'

// Urgent jobs should appear without reloading the page.
const REFRESH_MS = 10_000

function JobsPage() {
  const [category, setCategory] = useState<Category | ''>('')
  const [city, setCity] = useState<City | ''>('')
  const [onlyUrgent, setOnlyUrgent] = useState(false)
  const query = new URLSearchParams({ category, city })
  const { data, error } = useFetch<JobSummary[]>(`/jobs?${query}`, REFRESH_MS)

  return (
    <div className="page max-w-4xl space-y-6">
      <h1 className="text-4xl">Find jobs</h1>
      <div className="card grid gap-4 sm:grid-cols-2">
        <Field label="Service">
          <Select value={category} options={CATEGORIES} onChange={setCategory} placeholder="All services" />
        </Field>
        <Field label="City">
          <Select value={city} options={CITY_NAMES} onChange={setCity} placeholder="All cities" />
        </Field>
        <label className="text-ink flex cursor-pointer items-center gap-2 font-semibold">
          <input type="checkbox" checked={onlyUrgent} onChange={(e) => setOnlyUrgent(e.target.checked)} className="accent-brand size-5" />
          Only urgent jobs
        </label>
      </div>
      <Loader data={data} error={error}>
        {(allJobs) => {
          const jobs = onlyUrgent ? allJobs.filter((job) => job.urgentBonus !== null) : allJobs
          if (jobs.length === 0) return <p>No open jobs match this search. Try another city or service.</p>
          return (
            <div className="space-y-4">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          )
        }}
      </Loader>
    </div>
  )
}

export default JobsPage
