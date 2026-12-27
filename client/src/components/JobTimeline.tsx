import { Check } from 'lucide-react'
import type { JobDetail } from '../../../shared/types.ts'

/** Shows how far a job is. Every step is recorded by the server. */
function JobTimeline({ job }: { job: JobDetail }) {
  const isClosed = job.status === 'completed' || job.status === 'problem'
  const steps = [
    { label: 'Posted', isDone: true },
    { label: 'Price agreed', isDone: job.acceptedOfferId !== null },
    { label: 'Work finished', isDone: job.finishedAt !== null || job.status === 'completed' },
    { label: job.status === 'problem' ? 'Problem reported' : 'Confirmed', isDone: isClosed },
    { label: 'Reviews public', isDone: job.reviewsPublished },
  ]
  const current = steps.findIndex((step) => !step.isDone)

  return (
    <ol className="grid grid-cols-5">
      {steps.map((step, index) => (
        <li key={step.label} aria-current={index === current ? 'step' : undefined} className="text-center">
          <div className="flex items-center">
            <span className={`h-1 flex-1 ${index === 0 ? 'opacity-0' : step.isDone ? 'bg-green-700' : 'bg-slate-200'}`} />
            <span
              className={`grid size-8 place-items-center rounded-full text-sm font-extrabold ${
                step.isDone ? 'bg-green-700 text-white' : index === current ? 'bg-signal text-ink' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {step.isDone ? <Check aria-label="Done" className="size-4" strokeWidth={3} /> : index + 1}
            </span>
            <span className={`h-1 flex-1 ${index === steps.length - 1 ? 'opacity-0' : steps[index + 1].isDone ? 'bg-green-700' : 'bg-slate-200'}`} />
          </div>
          <p className={`mt-1.5 text-xs sm:text-sm ${index === current ? 'text-ink font-bold' : 'text-slate-600'}`}>{step.label}</p>
        </li>
      ))}
    </ol>
  )
}

export default JobTimeline
