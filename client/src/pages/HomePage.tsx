import { Search } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { CATEGORIES, CITY_NAMES, type Category, type City } from '../../../shared/constants.ts'
import type { HandymanSummary, Stats } from '../../../shared/types.ts'
import BosniaMap from '../components/BosniaMap'
import CategoryIcon from '../components/CategoryIcon'
import Field from '../components/Field'
import HandymanCard from '../components/HandymanCard'
import Loader from '../components/Loader'
import Select from '../components/Select'
import { useAuth } from '../context/AuthContext'
import { countByCity } from '../countByCity'
import { useFetch } from '../hooks/useFetch'
import { navigate } from '../hooks/useRoute'

function HomePage() {
  const { user } = useAuth()
  const { data, error } = useFetch<HandymanSummary[]>('/handymen')

  return (
    <>
      <Hero handymen={data ?? []} />
      <StatsStrip />
      <div className="page space-y-20 py-16">
        <Categories />
        <PriceStory />
        <section>
          <h2 className="mb-6 text-3xl">Best reviewed right now</h2>
          <Loader data={data} error={error}>
            {(handymen) => (
              <div className="grid gap-5 md:grid-cols-3">
                {handymen.slice(0, 3).map((handyman) => (
                  <HandymanCard key={handyman.id} handyman={handyman} canSave={user?.role === 'customer'} />
                ))}
              </div>
            )}
          </Loader>
        </section>
      </div>
    </>
  )
}

function Hero({ handymen }: { handymen: HandymanSummary[] }) {
  const { user } = useAuth()
  const [category, setCategory] = useState<Category | ''>('')
  const [city, setCity] = useState<City | ''>(user?.city ?? '')

  function handleSearch(event: FormEvent) {
    event.preventDefault()
    navigate(`/handymen?${new URLSearchParams({ category, city })}`)
  }

  return (
    <section className="bg-ink text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-14 lg:grid-cols-[6fr_5fr]">
        <div>
          <h1 className="text-5xl leading-[1.05] text-white sm:text-6xl">
            The price you agreed is <span className="text-signal">the price you pay.</span>
          </h1>
          <p className="mt-5 max-w-prose text-lg text-white/85">
            Find a handyman in Bosnia and Herzegovina, agree on a price in writing, and read reviews that are
            hard to fake and cannot be quietly changed.
          </p>
          <form onSubmit={handleSearch} className="mt-8 grid gap-3 rounded-2xl bg-white p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="What is broken?">
              <Select value={category} options={CATEGORIES} onChange={setCategory} placeholder="Any service" />
            </Field>
            <Field label="Where?">
              <Select value={city} options={CITY_NAMES} onChange={setCity} placeholder="Anywhere" />
            </Field>
            <button className="btn-signal"><Search aria-hidden className="size-5" /> Search</button>
          </form>
          <p className="mt-4">
            Not sure who you need? <a href="#/post-job" className="font-bold underline underline-offset-4">Describe the job</a> and get offers.
          </p>
        </div>
        <div className="mx-auto w-full max-w-md lg:max-w-none">
          <BosniaMap dark counts={countByCity(handymen)} selected={city} onSelect={(choice) => navigate(`/handymen?city=${encodeURIComponent(choice)}`)} />
        </div>
      </div>
    </section>
  )
}

function StatsStrip() {
  const { data } = useFetch<Stats>('/stats')
  if (!data) return null
  const items = [
    { value: data.handymen, label: 'handymen' },
    { value: data.completedJobs, label: 'finished jobs' },
    { value: `${data.overchargedKm} KM`, label: 'overcharging exposed' },
  ]
  return (
    <dl className="bg-signal text-ink">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-4 px-4 py-5 md:grid-cols-3">
        {items.map(({ value, label }) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="font-semibold">{label}</dt>
            <dd className="text-3xl font-extrabold tabular-nums">{value}</dd>
          </div>
        ))}
      </div>
    </dl>
  )
}

function Categories() {
  return (
    <section>
      <h2 className="mb-6 text-3xl">What do you need fixed?</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {CATEGORIES.map((category) => (
          <li key={category}>
            <a href={`#/handymen?category=${encodeURIComponent(category)}`} className="card-link text-ink flex h-full items-center gap-3 font-bold sm:p-4">
              <CategoryIcon category={category} className="text-brand size-7 shrink-0" />
              {category}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function PriceStory() {
  return (
    <section className="grid items-center gap-10 lg:grid-cols-2">
      <div>
        <h2 className="text-3xl sm:text-4xl">“It turned out to be more work.” Not without your approval.</h2>
        <ol className="mt-6 space-y-5">
          <Step number={1} title="The quote is saved">Both sides see the same price before work starts.</Step>
          <Step number={2} title="Changes need a yes">A handyman who finds a bigger problem must explain it and ask in the app.</Step>
          <Step number={3} title="The result is public">Everyone sees the quote, the change and what was really paid.</Step>
        </ol>
        <a href="#/trust" className="btn-primary mt-8">Try to cheat the reviews</a>
      </div>
      <div className="mx-auto w-full max-w-sm rotate-2 drop-shadow-xl">
        <div className="receipt text-ink">
          <p className="text-sm text-slate-600">Example job</p>
          <p className="text-xl font-extrabold">Three new sockets</p>
          <dl className="mt-3 divide-y-2 divide-dashed divide-slate-200">
            <ReceiptLine label="Quote" value="90 KM" />
            <ReceiptLine label="Burnt cable found" value="+ 40 KM" />
            <ReceiptLine label="Approved by customer" value="Yes" />
            <ReceiptLine label="Agreed" value="130 KM" isBig />
            <ReceiptLine label="Paid" value="130 KM" isBig />
          </dl>
        </div>
      </div>
    </section>
  )
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="bg-ink grid size-9 shrink-0 place-items-center rounded-full font-extrabold text-white">{number}</span>
      <div>
        <h3 className="text-lg">{title}</h3>
        <p>{children}</p>
      </div>
    </li>
  )
}

function ReceiptLine({ label, value, isBig = false }: { label: string; value: string; isBig?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt>{label}</dt>
      <dd className={`font-extrabold ${isBig ? 'text-2xl' : ''}`}>{value}</dd>
    </div>
  )
}

export default HomePage
