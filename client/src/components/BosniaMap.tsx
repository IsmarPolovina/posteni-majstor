import { CITY_NAMES, type City } from '../../../shared/constants.ts'
import { BOSNIA_PATH, projectCity } from '../data/bosnia'

type BosniaMapProps = {
  /** How many handymen each city has. */
  counts: Partial<Record<City, number>>
  selected: City | ''
  onSelect: (city: City) => void
  dark?: boolean
}

// These labels would run over a neighbour or the border on the right side.
const LABEL_LEFT: City[] = ['Brčko', 'Travnik', 'Prijedor', 'Bijeljina', 'Goražde', 'Trebinje']

/** A clickable map drawn as SVG, so it needs no map service or API key. */
function BosniaMap({ counts, selected, onSelect, dark = false }: BosniaMapProps) {
  return (
    <svg viewBox="-4 -4 292 284" className="w-full" role="group" aria-label="Map of Bosnia and Herzegovina">
      <path
        d={BOSNIA_PATH}
        strokeLinejoin="round"
        className={dark ? 'fill-brand stroke-white/40' : 'fill-brand-soft stroke-brand/40'}
      />
      {CITY_NAMES.map((city) => {
        const { x, y } = projectCity(city)
        const count = counts[city] ?? 0
        const isLeft = LABEL_LEFT.includes(city)
        const radius = count > 0 ? 6 + Math.min(count, 4) : 3
        return (
          <g
            key={city}
            role="button"
            tabIndex={0}
            aria-label={`${city}, ${count} handymen`}
            aria-pressed={city === selected}
            onClick={() => onSelect(city)}
            onKeyDown={(event) => (event.key === 'Enter' || event.key === ' ') && (event.preventDefault(), onSelect(city))}
            className="group cursor-pointer"
          >
            {/* Invisible, but makes small dots easy to tap. */}
            <circle cx={x} cy={y} r={13} className="fill-transparent" />
            <circle
              cx={x}
              cy={y}
              r={radius}
              strokeWidth={city === selected ? 3 : 0}
              className={`${count > 0 ? 'fill-signal' : dark ? 'fill-white/50' : 'fill-slate-400'} ${dark ? 'stroke-white' : 'stroke-ink'} group-hover:stroke-2`}
            />
            {count > 0 && (
              <text x={x} y={y + 3} textAnchor="middle" className="fill-ink text-[8.5px] font-extrabold">
                {count}
              </text>
            )}
            <text
              x={isLeft ? x - radius - 3 : x + radius + 3}
              y={y + 3}
              textAnchor={isLeft ? 'end' : 'start'}
              className={`text-[9px] ${city === selected ? 'font-extrabold' : 'font-semibold'} ${dark ? 'fill-white' : 'fill-ink'}`}
            >
              {city}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export default BosniaMap
