import type { JobSummary } from '../../../shared/types.ts'
import JobCard from '../components/JobCard'
import Loader from '../components/Loader'
import Reminders from '../components/Reminders'
import { useAuth } from '../context/AuthContext'
import { useFetch } from '../hooks/useFetch'

function MyJobsPage() {
  const { user } = useAuth()
  const { data, error } = useFetch<JobSummary[]>('/jobs/mine')
  const isHandyman = user?.role === 'handyman'

  return (
    <div className="page max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">My jobs</h1>
        {isHandyman ? (
          <a href={`#/handymen/${user.id}`} className="btn-secondary">My public profile</a>
        ) : (
          <a href="#/post-job" className="btn-primary">Post a job</a>
        )}
      </div>
      {!isHandyman && <Reminders />}
      <Loader data={data} error={error}>
        {(jobs) =>
          jobs.length === 0 ? (
            <p>
              {isHandyman ? 'You have not sent any offers yet. ' : 'You have not posted anything yet. '}
              <a href={isHandyman ? '#/jobs' : '#/post-job'} className="link">
                {isHandyman ? 'Browse open jobs' : 'Post your first job'}
              </a>
            </p>
          ) : (
            <div className="space-y-4">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} showStatus />
              ))}
            </div>
          )
        }
      </Loader>
    </div>
  )
}

export default MyJobsPage
