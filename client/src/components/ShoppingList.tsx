import { Check, ShoppingCart } from 'lucide-react'
import type { JobDetail, Material } from '../../../shared/types.ts'
import { formatPrice } from '../format'
import ActionButton from './ActionButton'

type ShoppingListProps = { job: JobDetail; materials: Material[]; isCustomer: boolean; onChange: () => void }

/** After the agreement both sides see who buys what and what is still missing. */
function ShoppingList({ job, materials, isCustomer, onChange }: ShoppingListProps) {
  const isActive = job.status === 'in_progress'

  return (
    <section className="card">
      <h2 className="flex items-center gap-2 text-xl"><ShoppingCart aria-hidden className="size-5" /> Materials</h2>
      {isActive && (
        <p className="mt-1 text-sm">
          {isCustomer ? 'Buy something yourself and the agreed price goes down.' : 'The customer decides who buys what. Keep your receipts.'}
        </p>
      )}
      <ul className="mt-3 divide-y divide-slate-200">
        {materials.map((material) => {
          const isMine = material.buyer === (isCustomer ? 'customer' : 'handyman')
          const path = `/jobs/${job.id}/materials/${material.id}`
          return (
            <li key={material.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-ink font-semibold">{material.name}, {formatPrice(material.price)}</p>
                <p className="flex items-center gap-1 text-sm">
                  {material.isBought && <Check aria-hidden className="size-4 text-green-800" />}
                  {isMine ? 'You' : isCustomer ? 'The handyman' : 'The customer'} {material.isBought ? 'bought this' : isMine ? 'buy this' : 'buys this'}
                </p>
              </div>
              {isActive && !material.isBought && (
                <div className="flex flex-wrap gap-2">
                  {isCustomer && !job.finishedAt && (
                    <ActionButton path={`${path}/buyer`} body={{ buyer: isMine ? 'handyman' : 'customer' }} className="btn-secondary px-3 py-2 text-sm" onDone={onChange}>
                      {isMine ? 'Handyman should buy it' : 'I will buy it'}
                    </ActionButton>
                  )}
                  {isMine && (
                    <ActionButton path={`${path}/bought`} className="btn-secondary px-3 py-2 text-sm" onDone={onChange}>Bought</ActionButton>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default ShoppingList
