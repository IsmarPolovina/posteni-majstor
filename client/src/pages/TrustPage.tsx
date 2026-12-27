import type { IntegrityReport } from '../../../shared/types.ts'
import CheatSimulator from '../components/CheatSimulator'
import Loader from '../components/Loader'
import { plural } from '../format'
import { useFetch } from '../hooks/useFetch'

const RULES = [
  { cheat: 'Writing fake reviews', answer: 'Only the customer and the handyman of a closed job can review, once each.' },
  { cheat: 'Reviewing yourself from a second account', answer: 'If both accounts used the same browser, the review counts 0%. Each phone number and email can open only one account.' },
  { cheat: 'Asking friends for many reviews', answer: 'Repeat reviews from one person count half, then a third. Reviewers who have only ever reviewed one person count half.' },
  { cheat: 'Threatening a bad review in return', answer: 'Neither side sees the other’s review until both are written or 14 days have passed. After that it is too late to answer with a revenge review.' },
  { cheat: 'Disappearing with the deposit', answer: 'The customer can report the problem and review without the handyman’s permission.' },
  { cheat: 'Not showing up', answer: 'Both sides agree on a day. If nobody comes, the customer reports it and the profile shows a no-show. After that day the handyman cannot cancel to hide it. Handymen can also report a customer who was not home, and both can object.' },
  { cheat: 'Hiding the cost of materials', answer: 'Materials and their prices are part of the offer. The customer can buy them alone, and then the price goes down.' },
  { cheat: 'Quoting low and charging more', answer: 'The quote is saved before work starts. A higher price needs the customer’s approval in the app, and the profile shows what was really paid.' },
  { cheat: 'Lying about the payment', answer: 'Both sides write down the amount. If the numbers differ, the payment is disputed and does not count for or against anybody. Disputes with three or more different people, in at least 20% of someone’s payments, show a warning to everyone.' },
  { cheat: 'Deleting bad reviews', answer: 'The database refuses edits and deletes, and every review is linked to the one before it.' },
]

function TrustPage() {
  const { data, error, reload } = useFetch<IntegrityReport>('/reviews/integrity')

  return (
    <div className="page max-w-4xl space-y-12">
      <div>
        <h1 className="text-4xl sm:text-5xl">How we keep reviews honest</h1>
        <p className="mt-2 text-lg text-slate-700">
          No system is impossible to cheat. Ours makes cheating slow, expensive and easy to spot.
        </p>
      </div>

      <CheatSimulator />

      <Loader data={data} error={error}>
        {(report) => <IntegrityCard report={report} onCheck={reload} />}
      </Loader>

      <dl className="divide-y divide-slate-200 border-y border-slate-200">
        {RULES.map(({ cheat, answer }) => (
          <div key={cheat} className="grid gap-1 py-4 sm:grid-cols-[14rem_1fr] sm:gap-6">
            <dt className="font-bold text-slate-900">{cheat}</dt>
            <dd>{answer}</dd>
          </div>
        ))}
      </dl>

      <section className="space-y-2">
        <h2 className="text-2xl">What we cannot stop yet</h2>
        <p>
          Two friends with separate phones could still invent a job and review each other. It costs them a new phone
          number every time, and those reviews count half, but it is possible.
        </p>
        <p>We also cannot see cash. In a single dispute we do not know who is lying, only a pattern shows it.</p>
      </section>
    </div>
  )
}

function IntegrityCard({ report, onCheck }: { report: IntegrityReport; onCheck: () => void }) {
  return (
    <section
      aria-live="polite"
      className={`rounded-2xl border-2 p-6 ${report.valid ? 'border-green-600 bg-green-50' : 'border-red-600 bg-red-50'}`}
    >
      <h2 className={`text-xl ${report.valid ? 'text-green-900' : 'text-red-900'}`}>
        {report.valid
          ? `${plural(report.reviewCount, 'review')} checked, none were changed`
          : `Review #${report.brokenAtReviewId} was changed after it was written`}
      </h2>
      <p className="mt-2">
        Each review carries a fingerprint made from its own text and the fingerprint before it. Changing one breaks
        the chain.
      </p>
      <p className="mt-3 text-sm break-all">
        {report.valid ? 'Latest fingerprint' : 'Last valid fingerprint'}: <code>{report.latestHash}</code>
      </p>
      <button onClick={onCheck} className="btn-secondary mt-4">Check again</button>
    </section>
  )
}

export default TrustPage
