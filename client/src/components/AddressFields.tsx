import type { Address } from '../../../shared/types.ts'
import Field from './Field'

type AddressFieldsProps = {
  address: Address
  onChange: (address: Address) => void
}

function AddressFields({ address, onChange }: AddressFieldsProps) {
  function update(field: keyof Address, value: string) {
    onChange({ ...address, [field]: value })
  }

  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="text-ink mb-1 text-lg font-bold">Address</legend>
      <p className="text-sm sm:col-span-2">Private. Only the handyman you choose sees it, and only while the work is going on.</p>
      <div className="sm:col-span-2">
        <Field label="Street and number">
          <input autoComplete="address-line1" value={address.street} onChange={(e) => update('street', e.target.value)} minLength={3} maxLength={120} required className="field" />
        </Field>
      </div>
      <Field label="Floor (optional)">
        <input value={address.floor} onChange={(e) => update('floor', e.target.value)} maxLength={20} placeholder="3" className="field" />
      </Field>
      <Field label="Apartment (optional)">
        <input value={address.apartment} onChange={(e) => update('apartment', e.target.value)} maxLength={20} placeholder="14" className="field" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="How to find you (optional)">
          <input value={address.note} onChange={(e) => update('note', e.target.value)} maxLength={200} placeholder="Name on the bell, entrance, lift, parking" className="field" />
        </Field>
      </div>
    </fieldset>
  )
}

export default AddressFields
