import { MoveHorizontal } from 'lucide-react'
import { useState } from 'react'
import type { Photo } from '../../../shared/types.ts'

type BeforeAfterProps = { title: string; before: Photo; after: Photo }

/** Two photos on top of each other. The slider decides how much of each is visible. */
function BeforeAfter({ title, before, after }: BeforeAfterProps) {
  const [position, setPosition] = useState(50)

  return (
    <div className="has-focus-visible:outline-brand relative aspect-4/3 overflow-hidden rounded-xl has-focus-visible:outline-3">
      <img src={`/api/photos/${after.id}`} alt={`${title}, after the work`} loading="lazy" className="absolute inset-0 size-full object-cover" />
      <img
        src={`/api/photos/${before.id}`}
        alt={`${title}, before the work`}
        loading="lazy"
        className="absolute inset-0 size-full object-cover"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      />
      <span className="bg-ink absolute top-2 left-2 rounded-lg px-2 py-0.5 text-sm font-bold text-white">Before</span>
      <span className="bg-signal text-ink absolute top-2 right-2 rounded-lg px-2 py-0.5 text-sm font-bold">After</span>
      <span aria-hidden className="absolute inset-y-0 w-1 -translate-x-1/2 bg-white" style={{ left: `${position}%` }}>
        <span className="text-ink absolute top-1/2 left-1/2 grid size-10 -translate-1/2 place-items-center rounded-full bg-white shadow-md">
          <MoveHorizontal className="size-5" />
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={position}
        onChange={(event) => setPosition(Number(event.target.value))}
        aria-label={`Compare before and after: ${title}`}
        className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
      />
    </div>
  )
}

export default BeforeAfter
