import { CalendarDays, MapPin } from 'lucide-react'
import type { HandymanSummary } from '../../../shared/types.ts'
import { formatFreeDay } from '../format'
import Avatar from './Avatar'
import ReputationLine from './ReputationLine'
import SaveButton from './SaveButton'
import ScoreBadge from './ScoreBadge'

type HandymanCardProps = {
  handyman: HandymanSummary
  /** Only customers can save handymen. */
  canSave: boolean
  onSaved?: () => void
}

function HandymanCard({ handyman, canSave, onSaved }: HandymanCardProps) {
  return (
    <div className="relative">
      <a href={`#/handymen/${handyman.id}`} className="card-link">
        <div className="flex items-start gap-4">
          <Avatar id={handyman.id} name={handyman.name} />
          <div className="min-w-0 flex-1">
            <h3 className="text-lg leading-tight">{handyman.name}</h3>
            <p className="text-brand text-sm font-semibold">{handyman.categories.join(', ')}</p>
            <p className="flex items-center gap-1 text-sm text-slate-600">
              <MapPin aria-hidden className="size-3.5" />
              {handyman.city}
              {handyman.distanceKm ? `, ${handyman.distanceKm} km away` : ''}
            </p>
            <p className="text-ink mt-1 flex items-center gap-1 text-sm font-bold">
              <CalendarDays aria-hidden className="size-3.5" />
              Free from: {formatFreeDay(handyman.nextFreeDay)}
            </p>
          </div>
          <ScoreBadge reputation={handyman.reputation} />
        </div>
        <p className="mt-3 mb-4">{handyman.bio}</p>
        <ReputationLine reputation={handyman.reputation} />
      </a>
      {/* Outside the link, because a button inside a link is not valid HTML. */}
      {canSave && (
        <div className="absolute top-17 right-6">
          <SaveButton handyman={handyman} iconOnly onChange={onSaved} />
        </div>
      )}
    </div>
  )
}

export default HandymanCard
