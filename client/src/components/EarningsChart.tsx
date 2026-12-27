import { useState } from 'react'
import { today } from '../../../shared/dates.ts'
import type { Earning } from '../../../shared/types.ts'
import { formatDay, formatPrice, plural } from '../format'

type View = 'month' | 'year' | 'job'
type Column = { key: string; label: string; title: string; amount: number; jobs: number }

const VIEWS: { value: View; label: string }[] = [
  { value: 'month', label: 'Per month' },
  { value: 'year', label: 'Per year' },
  { value: 'job', label: 'Per job' },
]
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const JOBS_SHOWN = 10

const sum = (earnings: Earning[]) => earnings.reduce((total, { amount }) => total + amount, 0)

/** Days start with "2026" or "2026-12", so a prefix finds a year or a month. */
function makeColumn(earnings: Earning[], prefix: string, label: string, title: string): Column {
  const matching = earnings.filter(({ day }) => day.startsWith(prefix))
  return { key: prefix, label, title, amount: sum(matching), jobs: matching.length }
}

function EarningsChart({ earnings }: { earnings: Earning[] }) {
  const currentYear = today().slice(0, 4)
  const years = [...new Set([currentYear, ...earnings.map(({ day }) => day.slice(0, 4))])].sort()
  const [view, setView] = useState<View>('month')
  const [year, setYear] = useState(currentYear)

  const visible = view === 'year' ? earnings : earnings.filter(({ day }) => day.startsWith(year))
  const columns =
    view === 'year'
      ? years.map((item) => makeColumn(earnings, item, item, item))
      : MONTHS.map((month, index) =>
          makeColumn(earnings, `${year}-${String(index + 1).padStart(2, '0')}`, month, `${month} ${year}`),
        )

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Earnings</h2>
        <div className="flex flex-wrap items-center gap-3">
          {view !== 'year' && (
            <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year" className="field w-auto py-1.5">
              {years.map((item) => <option key={item}>{item}</option>)}
            </select>
          )}
          <div role="group" aria-label="Group earnings" className="flex rounded-xl bg-slate-100 p-1">
            {VIEWS.map(({ value, label }) => (
              <button
                key={value}
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className="aria-pressed:text-ink rounded-lg px-3 py-1.5 font-semibold aria-pressed:bg-white aria-pressed:shadow-sm"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-4">
        <strong className="text-ink text-4xl font-extrabold">{formatPrice(sum(visible))}</strong>{' '}
        from {plural(visible.length, 'job')} {view === 'year' ? 'in total' : `in ${year}`}
      </p>

      {visible.length === 0 ? (
        <p className="py-10">No finished jobs in this period yet.</p>
      ) : view === 'job' ? (
        <JobBars key={year} earnings={visible} />
      ) : (
        <>
          <Columns columns={columns} />
          <ColumnTable columns={columns} heading={view === 'year' ? 'Year' : 'Month'} />
        </>
      )}
    </section>
  )
}

/** Rounds the top of the chart up to a clean number such as 500 or 2,000. */
function roundUp(value: number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(value, 10)))
  return [1, 2, 4, 6, 8, 10].map((step) => step * power).find((candidate) => candidate >= value)!
}

function Columns({ columns }: { columns: Column[] }) {
  const highest = Math.max(...columns.map(({ amount }) => amount))
  const top = roundUp(highest)

  return (
    <div className="mt-8 flex gap-3" role="group" aria-label="Earnings chart in KM">
      <div aria-hidden className="flex h-56 flex-col justify-between text-right text-xs text-slate-600 tabular-nums">
        {[top, top / 2, 0].map((tick) => <span key={tick} className="-my-2">{tick.toLocaleString('en-GB')}</span>)}
      </div>
      <div className="relative flex-1">
        <div aria-hidden className="absolute inset-x-0 top-0 flex h-56 flex-col justify-between">
          {[1, 2, 3].map((line) => <span key={line} className="h-px bg-slate-200" />)}
        </div>
        <ul className="relative flex justify-around">
          {columns.map((column) => (
            <li key={column.key} tabIndex={0} aria-label={describe(column)} className="group relative flex-1 rounded">
              <div className="flex h-56 flex-col items-center justify-end">
                {column.amount === highest && (
                  <span className="text-ink mb-1 text-xs font-bold whitespace-nowrap tabular-nums">{column.amount.toLocaleString('en-GB')}</span>
                )}
                <span
                  className="bg-brand group-hover:bg-brand-dark group-focus:bg-brand-dark w-3/5 max-w-10 rounded-t"
                  style={{ height: `${(column.amount / top) * 100}%` }}
                />
              </div>
              <span aria-hidden className="mt-2 block text-center text-xs text-slate-600">
                <span className="sm:hidden">{column.label.length === 3 ? column.label[0] : column.label}</span>
                <span className="hidden sm:inline">{column.label}</span>
              </span>
              <span aria-hidden className="bg-ink pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg px-3 py-2 text-sm whitespace-nowrap text-white group-hover:block group-focus:block">
                {describe(column)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function describe({ title, amount, jobs }: Column) {
  return `${title}: ${formatPrice(amount)}, ${plural(jobs, 'job')}`
}

function ColumnTable({ columns, heading }: { columns: Column[]; heading: string }) {
  return (
    <details className="mt-5">
      <summary className="link">Show as a table</summary>
      <table className="mt-3 w-full max-w-md text-left tabular-nums">
        <thead>
          <tr className="border-b-2 border-slate-200">
            <th className="py-1.5">{heading}</th>
            <th className="text-right">Jobs</th>
            <th className="text-right">Earned</th>
          </tr>
        </thead>
        <tbody>
          {columns.map((column) => (
            <tr key={column.key} className="border-b border-slate-100">
              <td className="py-1.5">{column.title}</td>
              <td className="text-right">{column.jobs}</td>
              <td className="text-right">{formatPrice(column.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

function JobBars({ earnings }: { earnings: Earning[] }) {
  const [showAll, setShowAll] = useState(false)
  const highest = Math.max(1, ...earnings.map(({ amount }) => amount))
  const shown = showAll ? earnings : earnings.slice(0, JOBS_SHOWN)

  return (
    <>
      <p className="mt-6 mb-2 text-sm">Newest first</p>
      <ul>
        {shown.map((job) => (
          <li key={job.jobId}>
            <a href={`#/jobs/${job.jobId}`} className="grid items-center gap-x-4 rounded-lg px-2 py-2 hover:bg-slate-50 sm:grid-cols-[17rem_1fr]">
              <span>
                <span className="text-ink block font-semibold">{job.title}</span>
                <span className="text-sm text-slate-600">{formatDay(job.day)}</span>
              </span>
              <span className="flex items-center gap-3">
                <span aria-hidden className="bg-brand h-4 min-w-0.5 rounded-r" style={{ width: `${(job.amount / highest) * 75}%` }} />
                <span className="text-ink font-bold whitespace-nowrap tabular-nums">{formatPrice(job.amount)}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      {earnings.length > JOBS_SHOWN && (
        <button onClick={() => setShowAll(!showAll)} className="link mt-3">
          {showAll ? 'Show fewer' : `Show all ${earnings.length} jobs`}
        </button>
      )}
    </>
  )
}

export default EarningsChart
