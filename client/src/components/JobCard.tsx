import { MapPin } from 'lucide-react'
import type { JobSummary } from '../../../shared/types.ts'
import { formatDate, plural, STATUS_LABELS } from '../format'
import CategoryIcon from './CategoryIcon'
import UrgentTag from './UrgentTag'

function JobCard({ job, showStatus = false }: { job: JobSummary; showStatus?: boolean }) {
  return (
    <a href={`#/jobs/${job.id}`} className="card-link flex gap-4">
      {job.photoId ? (
        <img src={`/api/photos/${job.photoId}`} alt="" loading="lazy" className="size-20 shrink-0 rounded-2xl object-cover sm:size-28" />
      ) : (
        <span className="bg-brand-soft text-brand grid size-20 shrink-0 place-items-center rounded-2xl sm:size-28">
          <CategoryIcon category={job.category} className="size-8" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start gap-2">
          <h3 className="mr-auto text-lg leading-tight">{job.title}</h3>
          <UrgentTag bonus={job.urgentBonus} />
          {job.hasCustomerWarning && !showStatus && <Tag text="Payment warning" className="bg-amber-200 text-amber-950" />}
          {job.cancelledBy && <Tag text="Handyman cancelled" className="bg-red-700 text-white" />}
          {job.paymentState === 'waiting' && <Tag text="Payment not confirmed" className="bg-signal text-ink" />}
          {job.paymentState === 'disputed' && <Tag text="Payment disputed" className="bg-amber-200 text-amber-950" />}
          {showStatus && <Tag text={STATUS_LABELS[job.status]} className="bg-slate-200 text-slate-800" />}
          {job.invitedYou && <Tag text="You were asked directly" className="bg-brand text-white" />}
        </div>
        <p className="mt-1 line-clamp-2">{job.description}</p>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
          <span className="flex items-center gap-1">
            <MapPin aria-hidden className="size-3.5" />
            {job.city}
            {job.distanceKm ? `, ${job.distanceKm} km away` : ''}
          </span>
          <span>{formatDate(job.createdAt)}</span>
          <strong className="text-ink">{plural(job.offerCount, 'offer')}</strong>
        </p>
      </div>
    </a>
  )
}

function Tag({ text, className }: { text: string; className: string }) {
  return <span className={`rounded-lg px-2 py-0.5 text-sm font-bold ${className}`}>{text}</span>
}

export default JobCard
