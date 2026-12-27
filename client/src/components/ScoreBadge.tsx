import type { Reputation } from '../../../shared/types.ts'

function colorFor(score: number | null) {
  if (score === null) return 'bg-slate-200 text-slate-700'
  if (score >= 4) return 'bg-green-700 text-white'
  if (score >= 3) return 'bg-amber-200 text-amber-950'
  return 'bg-red-700 text-white'
}

function ScoreBadge({ reputation }: { reputation: Reputation }) {
  const { score } = reputation
  return (
    <span className={`rounded-xl px-3 py-1.5 text-lg font-extrabold tabular-nums ${colorFor(score)}`}>
      <span className="sr-only">Score: </span>
      {score?.toFixed(1) ?? 'New'}
    </span>
  )
}

export default ScoreBadge
