import { Plus, X } from 'lucide-react'
import { MAX_MATERIALS } from '../../../shared/constants.ts'

/** The price is text while somebody is typing. */
export type MaterialRow = { name: string; price: string }

type MaterialsFieldsProps = { rows: MaterialRow[]; onChange: (rows: MaterialRow[]) => void }

/** The handyman lists what has to be bought, one row each. */
function MaterialsFields({ rows, onChange }: MaterialsFieldsProps) {
  function change(index: number, part: Partial<MaterialRow>) {
    onChange(rows.map((row, position) => (position === index ? { ...row, ...part } : row)))
  }

  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold text-slate-800">Materials (optional)</legend>
      <p className="text-sm text-slate-600">What has to be bought and the price. The customer decides who buys it.</p>
      {rows.map((row, index) => (
        <div key={index} className="flex gap-2">
          <input value={row.name} onChange={(e) => change(index, { name: e.target.value })} aria-label={`Material ${index + 1}`} placeholder="Pipe, 2 m" minLength={2} maxLength={80} required className="field min-w-0 flex-1" />
          <input type="number" value={row.price} onChange={(e) => change(index, { price: e.target.value })} aria-label={`Price of material ${index + 1} in KM`} placeholder="KM" min={0} max={100000} step={1} required className="field w-24 shrink-0" />
          <button type="button" onClick={() => onChange(rows.filter((_, position) => position !== index))} aria-label={`Remove material ${index + 1}`} className="shrink-0 p-2 text-slate-600 hover:text-red-700">
            <X aria-hidden className="size-5" />
          </button>
        </div>
      ))}
      {rows.length < MAX_MATERIALS && (
        <button type="button" onClick={() => onChange([...rows, { name: '', price: '' }])} className="link inline-flex items-center gap-1">
          <Plus aria-hidden className="size-4" /> Add a material
        </button>
      )}
    </fieldset>
  )
}

export default MaterialsFields
