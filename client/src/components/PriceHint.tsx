import type { Category } from '../../../shared/constants.ts'
import type { PriceGuide } from '../../../shared/types.ts'
import { useFetch } from '../hooks/useFetch'

type Work = { category: Category; task: string | null }

const guidePath = ({ category, task }: Work) => `/prices?${new URLSearchParams({ category, task: task ?? '' })}`

/** The usual price of earlier jobs, so nobody has to guess what is fair. */
function PriceHint({ category, task }: Work) {
  const { data: guide } = useFetch<PriceGuide>(guidePath({ category, task }))
  if (!guide) return null

  return (
    <div className="bg-brand-soft text-brand-dark rounded-xl px-4 py-3">
      <p>
        <strong>Usual price for {(guide.task ?? category).toLowerCase()}: {guide.low} to {guide.high} KM.</strong> The average is {guide.average} KM.
      </p>
      <p className="text-sm">Work only, without materials. From {guide.sampleSize} finished jobs{guide.task ? ' of this kind' : ', small and big ones'}.</p>
    </div>
  )
}

/** Compares one offer with the usual price. */
export function PriceCheck({ category, task, price }: Work & { price: number }) {
  const { data: guide } = useFetch<PriceGuide>(guidePath({ category, task }))
  if (!guide) return null
  if (price > guide.high) {
    return <p className="font-semibold text-red-700">Above the usual {guide.low} to {guide.high} KM. Ask why before you accept.</p>
  }
  if (price < guide.low) {
    return <p className="font-semibold text-amber-800">Below the usual {guide.low} to {guide.high} KM. Ask what is included.</p>
  }
  return <p className="font-semibold text-green-800">Within the usual {guide.low} to {guide.high} KM</p>
}

export default PriceHint
