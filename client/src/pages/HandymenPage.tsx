import { useState } from 'react'
import { CATEGORIES, CITY_NAMES, type Category, type City } from '../../../shared/constants.ts'
import type { HandymanSummary } from '../../../shared/types.ts'
import BosniaMap from '../components/BosniaMap'
import Field from '../components/Field'
import HandymanCard from '../components/HandymanCard'
import Loader from '../components/Loader'
import Select from '../components/Select'
import { useAuth } from '../context/AuthContext'
import { countByCity } from '../countByCity'
import { useFetch } from '../hooks/useFetch'

type HandymenPageProps = {
  initialCategory: Category | ''
  initialCity: City | ''
}

function HandymenPage({ initialCategory, initialCity }: HandymenPageProps) {
  const { user } = useAuth()
  const [category, setCategory] = useState(initialCategory)
  const [near, setNear] = useState<City | ''>(initialCity || (user?.city ?? ''))
  const [sort, setSort] = useState(initialCity ? 'distance' : 'score')
  const query = new URLSearchParams({ category, near, sort })
  const { data, error } = useFetch<HandymanSummary[]>(`/handymen?${query}`)

  function selectOnMap(city: City) {
    setNear(city)
    setSort('distance')
  }

  return (
    <div className="page">
      <h1 className="text-4xl">Find a handyman</h1>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <aside className="space-y-4 lg:order-last lg:sticky lg:top-20 lg:self-start">
          <div className="card space-y-4">
            <Field label="Service">
              <Select value={category} options={CATEGORIES} onChange={setCategory} placeholder="All services" />
            </Field>
            <Field label="Near">
              <Select value={near} options={CITY_NAMES} onChange={setNear} placeholder="Anywhere" />
            </Field>
            <Field label="Sort by">
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="field">
                <option value="score">Best reviews</option>
                <option value="distance">Closest first</option>
                <option value="soonest">Free soonest</option>
              </select>
            </Field>
          </div>
          <div className="card hidden lg:block">
            <BosniaMap counts={countByCity(data ?? [])} selected={near} onSelect={selectOnMap} />
          </div>
        </aside>
        <Loader data={data} error={error}>
          {(handymen) =>
            handymen.length === 0 ? (
              <p className="card self-start">
                Nobody offers this service yet. <a href="#/post-job" className="link">Post the job</a> and handymen can come to you.
              </p>
            ) : (
              <div className="space-y-5">
                {handymen.map((handyman) => (
                  <HandymanCard key={handyman.id} handyman={handyman} canSave={user?.role === 'customer'} />
                ))}
              </div>
            )
          }
        </Loader>
      </div>
    </div>
  )
}

export default HandymenPage
