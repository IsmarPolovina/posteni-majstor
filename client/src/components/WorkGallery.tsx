import { BadgeCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { Category } from '../../../shared/constants.ts'
import type { WorkItem } from '../../../shared/types.ts'
import { api } from '../api'
import { useSubmit } from '../hooks/useSubmit'
import AddWorkForm from './AddWorkForm'
import BeforeAfter from './BeforeAfter'
import CategoryIcon from './CategoryIcon'
import { ErrorText } from './Loader'
import { PhotoStrip } from './Photos'

type WorkGalleryProps = {
  work: WorkItem[]
  categories: Category[]
  isOwn: boolean
  onChange: () => void
}

/** Previous work in photos, with one button per kind of service. */
function WorkGallery({ work, categories, isOwn, onChange }: WorkGalleryProps) {
  const [selected, setSelected] = useState<Category | null>(null)
  const services = [...new Set(work.map(({ category }) => category))]
  const shown = selected ? work.filter(({ category }) => category === selected) : work

  return (
    <section className="space-y-4">
      <h2 className="text-2xl">Previous work</h2>
      {services.length > 1 && (
        <div role="group" aria-label="Filter work by service" className="flex flex-wrap gap-2">
          <FilterButton isActive={selected === null} onClick={() => setSelected(null)}>All ({work.length})</FilterButton>
          {services.map((service) => (
            <FilterButton key={service} isActive={selected === service} onClick={() => setSelected(service)}>
              <CategoryIcon category={service} className="size-4" />
              {service} ({work.filter(({ category }) => category === service).length})
            </FilterButton>
          ))}
        </div>
      )}
      {work.length === 0 && <p>No photos of previous work yet.</p>}
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((item) => (
          <WorkCard key={item.photos[0].id} item={item} isOwn={isOwn} onRemoved={onChange} />
        ))}
      </ul>
      {isOwn && <AddWorkForm categories={categories} onAdded={onChange} />}
    </section>
  )
}

type FilterButtonProps = { isActive: boolean; onClick: () => void; children: ReactNode }

function FilterButton({ isActive, onClick, children }: FilterButtonProps) {
  return (
    <button
      aria-pressed={isActive}
      onClick={onClick}
      className="text-ink aria-pressed:border-brand aria-pressed:bg-brand flex items-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 font-semibold hover:border-slate-400 aria-pressed:text-white"
    >
      {children}
    </button>
  )
}

function WorkCard({ item, isOwn, onRemoved }: { item: WorkItem; isOwn: boolean; onRemoved: () => void }) {
  const { isBusy, error, submit } = useSubmit()
  const before = item.photos.find(({ kind }) => kind === 'before')
  const after = item.photos.find(({ kind }) => kind === 'after')
  const others = item.photos.filter((photo) => photo !== before && photo !== after)

  function handleRemove() {
    if (!window.confirm(`Remove "${item.title}" from your profile?`)) return
    submit(async () => {
      await api.post(`/work/${item.sampleId}/delete`)
      onRemoved()
    })
  }

  return (
    <li className="card space-y-3">
      {before && after ? <BeforeAfter title={item.title} before={before} after={after} /> : <PhotoStrip photos={item.photos} />}
      {before && after && <PhotoStrip photos={others} />}
      <div>
        <h3 className="text-lg leading-tight">{item.title}</h3>
        <p className="text-sm text-slate-600">{item.category}</p>
      </div>
      {item.sampleId === null ? (
        <p className="flex items-center gap-1.5 text-sm font-bold text-green-800">
          <BadgeCheck aria-hidden className="size-4" /> Real job from this site
        </p>
      ) : (
        <p className="text-sm text-slate-600">Added by the handyman, not checked</p>
      )}
      {isOwn && item.sampleId !== null && (
        <button disabled={isBusy} onClick={handleRemove} className="link text-sm">Remove</button>
      )}
      <ErrorText message={error} />
    </li>
  )
}

export default WorkGallery
