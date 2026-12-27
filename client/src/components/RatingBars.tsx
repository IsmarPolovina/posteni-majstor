import type { Review } from '../../../shared/types.ts'

/** How the ratings are spread. Reviews that do not count are left out. */
function RatingBars({ reviews }: { reviews: Review[] }) {
  const counted = reviews.filter((review) => review.weight > 0)
  return (
    <dl className="space-y-1.5">
      {[5, 4, 3, 2, 1].map((stars) => {
        const count = counted.filter((review) => review.rating === stars).length
        const percent = counted.length > 0 ? (count / counted.length) * 100 : 0
        return (
          <div key={stars} className="flex items-center gap-3 text-sm tabular-nums">
            <dt className="w-12">{stars} star{stars > 1 && 's'}</dt>
            <dd className="flex flex-1 items-center gap-3">
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                <span className="bg-signal block h-full rounded-full" style={{ width: `${percent}%` }} />
              </span>
              <span className="text-ink w-4 font-bold">{count}</span>
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

export default RatingBars
