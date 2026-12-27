import { useState } from 'react'
import { weighReview, weightedScore, type ReviewEvidence } from '../../../shared/trust.ts'

type SimulatedReview = { rating: number; weight: number }

const HONEST: ReviewEvidence = { sharedDevice: false, earlierReviews: 0, peopleReviewed: 3 }

// A handyman with a bad record: six real customers.
const START: SimulatedReview[] = [1, 1, 2, 1, 2, 1].map((rating) => ({ rating, weight: weighReview(HONEST).weight }))

/** Lets visitors attack the score. Uses exactly the same rules as the server. */
function CheatSimulator() {
  const [reviews, setReviews] = useState(START)
  const [friendReviews, setFriendReviews] = useState(0)
  const [lastWeight, setLastWeight] = useState<number | null>(null)

  const normalAverage = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
  const ourScore = weightedScore(reviews) ?? 0
  const fakeCount = reviews.length - START.length

  function addFake(evidence: Partial<ReviewEvidence>) {
    const { weight } = weighReview({ ...HONEST, ...evidence })
    setReviews((current) => [...current, { rating: 5, weight }])
    setLastWeight(weight)
  }

  function askSameFriend() {
    addFake({ earlierReviews: friendReviews, peopleReviewed: 1 })
    setFriendReviews((current) => current + 1)
  }

  function reset() {
    setReviews(START)
    setFriendReviews(0)
    setLastWeight(null)
  }

  return (
    <section className="bg-ink rounded-3xl p-6 text-white sm:p-10">
      <h2 className="text-3xl text-white">Try to cheat</h2>
      <p className="mt-2 max-w-prose text-lg text-white/85">
        This handyman earned six honest reviews, all with 1 or 2 stars. Add fake 5-star reviews and watch both scores.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Meter label="Normal website, simple average" score={normalAverage} />
        <Meter label="Pošteni Majstor" score={ourScore} isOurs />
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <button onClick={() => addFake({ sharedDevice: true })} className="btn-signal">Review myself</button>
        <button onClick={askSameFriend} className="btn-signal">Ask the same friend</button>
        <button onClick={() => addFake({ peopleReviewed: 1 })} className="btn-signal">Use a new phone and number</button>
        <button onClick={reset} className="rounded-xl px-4 py-3 font-bold underline underline-offset-4">Start over</button>
      </div>
      <p aria-live="polite" className="mt-4 min-h-6 text-white/85">
        {lastWeight !== null &&
          `${fakeCount} fake so far. The last one counts ${Math.round(lastWeight * 100)}% on Pošteni Majstor and 100% on a normal website.`}
      </p>
    </section>
  )
}

function Meter({ label, score, isOurs = false }: { label: string; score: number; isOurs?: boolean }) {
  return (
    <div className="rounded-2xl bg-white/10 p-5">
      <p className="font-semibold">{label}</p>
      <p className={`mt-1 text-6xl font-extrabold tabular-nums ${isOurs ? 'text-signal' : ''}`}>{score.toFixed(1)}</p>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/20">
        <div
          className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${isOurs ? 'bg-signal' : 'bg-white'}`}
          style={{ width: `${(score / 5) * 100}%` }}
        />
      </div>
    </div>
  )
}

export default CheatSimulator
