import { Zap } from 'lucide-react'
import { formatPrice } from '../format'

/** Shows nothing for a normal job. */
function UrgentTag({ bonus }: { bonus: number | null }) {
  if (bonus === null) return null
  return (
    <span className="flex items-center gap-1 rounded-lg bg-red-700 px-2 py-0.5 text-sm font-bold text-white">
      <Zap aria-hidden className="size-3.5" />
      Urgent{bonus > 0 && `, +${formatPrice(bonus)}`}
    </span>
  )
}

export default UrgentTag
