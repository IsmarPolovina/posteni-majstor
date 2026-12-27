import { CircleCheck, ShieldCheck, TriangleAlert } from 'lucide-react'
import type { Reputation } from '../../../shared/types.ts'
import { plural } from '../format'

/** Short facts about a person. Price honesty and problems exist only for handymen. */
function ReputationLine({ reputation }: { reputation: Reputation }) {
  const { reviewCount, priceHonesty, problemJobs, payments, reliability, guarantee } = reputation
  const isHonest = priceHonesty !== null && priceHonesty >= 80

  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold">
      <li className="font-normal text-slate-600">{reviewCount === 0 ? 'No reviews yet' : plural(reviewCount, 'review')}</li>
      {priceHonesty !== null && (
        <li className={`flex items-center gap-1.5 ${isHonest ? 'text-green-800' : 'text-red-700'}`}>
          {isHonest ? <CircleCheck aria-hidden className="size-4" /> : <TriangleAlert aria-hidden className="size-4" />}
          {priceHonesty}% kept the price
        </li>
      )}
      {guarantee.jobs > 0 && guarantee.ignored === 0 && (
        <li className="flex items-center gap-1.5 text-green-800">
          <ShieldCheck aria-hidden className="size-4" /> Gives a guarantee
        </li>
      )}
      {guarantee.ignored > 0 && (
        <li className="flex items-center gap-1.5 text-red-700">
          <TriangleAlert aria-hidden className="size-4" /> Ignored a guarantee
        </li>
      )}
      {reliability.noShows > 0 && (
        <li className="flex items-center gap-1.5 text-red-700">
          <TriangleAlert aria-hidden className="size-4" /> {plural(reliability.noShows, 'no-show')}
        </li>
      )}
      {reliability.contestedNoShows > 0 && (
        <li className="text-slate-600">{plural(reliability.contestedNoShows, 'contested no-show')}</li>
      )}
      {problemJobs > 0 && (
        <li className="flex items-center gap-1.5 text-red-700">
          <TriangleAlert aria-hidden className="size-4" /> {plural(problemJobs, 'reported problem')}
        </li>
      )}
      {priceHonesty === null && payments.total > 0 && payments.disputed === 0 && (
        <li className="flex items-center gap-1.5 text-green-800">
          <CircleCheck aria-hidden className="size-4" /> Paid as agreed
        </li>
      )}
      {payments.disputed > 0 && (
        <li className={`flex items-center gap-1.5 ${payments.hasPattern ? 'text-red-700' : 'text-slate-600'}`}>
          {payments.hasPattern && <TriangleAlert aria-hidden className="size-4" />}
          {payments.disputed} of {plural(payments.total, 'payment')} disputed
        </li>
      )}
    </ul>
  )
}

export default ReputationLine
