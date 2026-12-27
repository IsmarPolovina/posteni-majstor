import { MapPin, MessageCircle, Phone } from 'lucide-react'
import type { JobDetail } from '../../../shared/types.ts'

/** Phone, Viber and address, shared once both sides agree on a job. */
function AddressCard({ job, isCustomer }: { job: JobDetail; isCustomer: boolean }) {
  const { address, contact, city } = job
  const mapLink = `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: `${address?.street}, ${city}` })}`

  return (
    <section className="card grid gap-6 sm:grid-cols-2">
      {contact && (
        <div>
          <h2 className="text-lg">Talk to {contact.name}</h2>
          <p className="text-ink text-xl font-bold tabular-nums">{contact.phone}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`tel:${contact.phone}`} className="btn-primary"><Phone aria-hidden className="size-5" /> Call</a>
            <a href={`viber://chat?number=${encodeURIComponent(contact.phone)}`} className="btn-secondary">
              <MessageCircle aria-hidden className="size-5" /> Viber
            </a>
          </div>
          {job.status === 'in_progress' && <p className="mt-3 text-sm">Talk about the details there. A new price only counts when it is approved here.</p>}
        </div>
      )}
      {address && (
        <div>
          <h2 className="flex items-center gap-2 text-lg"><MapPin aria-hidden className="size-5" /> Address</h2>
          <p className="text-ink mt-1 font-semibold">{address.street}, {city}</p>
          {(address.floor || address.apartment) && (
            <p>{[address.floor && `Floor ${address.floor}`, address.apartment && `Apartment ${address.apartment}`].filter(Boolean).join(', ')}</p>
          )}
          {address.note && <p>{address.note}</p>}
          {isCustomer ? (
            <p className="mt-1 text-sm text-slate-600">
              {contact ? `${contact.name} sees this only while the work is going on.` : 'Nobody sees this until you accept an offer.'}
            </p>
          ) : (
            <a href={mapLink} target="_blank" rel="noreferrer" className="link">Open in Google Maps</a>
          )}
        </div>
      )}
    </section>
  )
}

export default AddressCard
