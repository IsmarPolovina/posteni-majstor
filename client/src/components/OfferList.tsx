import { CalendarDays, ShieldCheck } from 'lucide-react'
import type { Category } from '../../../shared/constants.ts'
import type { Material, Offer } from '../../../shared/types.ts'
import { api } from '../api'
import { formatDayRange, formatPrice } from '../format'
import { useSubmit } from '../hooks/useSubmit'
import Avatar from './Avatar'
import { ErrorText } from './Loader'
import { PriceCheck } from './PriceHint'
import ReputationLine from './ReputationLine'
import ScoreBadge from './ScoreBadge'

type OfferListProps = {
  jobId: number
  category: Category
  task: string | null
  offers: Offer[]
  urgentBonus: number | null
  acceptedOfferId: number | null
  isOpen: boolean
  canAccept: boolean
  onAccepted: () => void
}

const totalPrice = (materials: Material[]) => materials.reduce((sum, { price }) => sum + price, 0)

function OfferList({ jobId, category, task, offers, urgentBonus, acceptedOfferId, isOpen, canAccept, onAccepted }: OfferListProps) {
  const { isBusy, error, submit } = useSubmit()

  function accept(offerId: number) {
    submit(async () => {
      await api.post(`/jobs/${jobId}/accept`, { offerId })
      onAccepted()
    })
  }

  return (
    <div className="space-y-3">
      <ErrorText message={error} />
      {offers.map((offer) => (
        <div key={offer.id} className={`card ${offer.id === acceptedOfferId ? 'ring-2 ring-green-700' : ''}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar id={offer.handymanId} name={offer.handymanName} />
              <div>
                <a href={`#/handymen/${offer.handymanId}`} className="link text-lg">{offer.handymanName}</a>
                <ReputationLine reputation={offer.reputation} />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ScoreBadge reputation={offer.reputation} />
              <p className="text-ink text-right text-2xl font-extrabold tabular-nums">
                {formatPrice(offer.price + totalPrice(offer.materials))}
                {urgentBonus ? <span className="block text-sm font-normal">with {formatPrice(urgentBonus)} extra</span> : null}
              </p>
            </div>
          </div>
          <p className="mt-3">{offer.message}</p>
          {offer.materials.length > 0 && (
            <p className="mt-3 rounded-xl bg-slate-100 px-4 py-3">
              Work {formatPrice(offer.price)}. Materials {formatPrice(totalPrice(offer.materials))}:{' '}
              {offer.materials.map(({ name, price }) => `${name} (${price} KM)`).join(', ')}
              {canAccept && <span className="block text-sm">You can also buy these yourself after you accept.</span>}
            </p>
          )}
          {offer.guaranteeMonths > 0 && (
            <p className="mt-3 flex items-center gap-2 font-semibold text-green-800">
              <ShieldCheck aria-hidden className="size-5" /> {offer.guaranteeMonths} months guarantee
            </p>
          )}
          {canAccept && <div className="mt-3"><PriceCheck category={category} task={task} price={offer.price - (urgentBonus ?? 0)} /></div>}
          <p className="text-ink mt-3 flex items-center gap-2 font-bold">
            <CalendarDays aria-hidden className="size-5" /> {formatDayRange(offer.startDate, offer.days)}
          </p>
          {isOpen && !offer.isStillFree && (
            <p className="mt-2 font-semibold text-red-700">These days are taken now. The handyman has to suggest new ones.</p>
          )}
          {offer.id === acceptedOfferId && <p className="mt-2 font-semibold text-green-800">Accepted</p>}
          {canAccept && offer.isStillFree && (
            <button disabled={isBusy} onClick={() => accept(offer.id)} className="btn-primary mt-4">
              Accept {offer.handymanName.split(' ')[0]}’s offer
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

export default OfferList
