import type { SavedHandyman } from '../../../shared/types.ts'
import { api } from '../api'
import HandymanCard from '../components/HandymanCard'
import Loader, { ErrorText } from '../components/Loader'
import { formatFreeDay } from '../format'
import { useFetch } from '../hooks/useFetch'
import { useSubmit } from '../hooks/useSubmit'

const REFRESH_MS = 10_000

function SavedPage() {
  const { data, error, reload } = useFetch<SavedHandyman[]>('/saved', REFRESH_MS)

  return (
    <div className="page max-w-3xl space-y-6">
      <h1 className="text-4xl">Saved handymen</h1>
      <Loader data={data} error={error}>
        {(handymen) =>
          handymen.length === 0 ? (
            <p>
              Tap the heart on a handyman to keep them here for the next repair.{' '}
              <a href="#/handymen" className="link">Find a handyman</a>
            </p>
          ) : (
            <ul className="space-y-5">
              {handymen.map((handyman) => (
                <li key={handyman.id} className="space-y-2">
                  {handyman.earlierThan && <EarlierDay handyman={handyman} onChange={reload} />}
                  <HandymanCard handyman={handyman} canSave onSaved={reload} />
                </li>
              ))}
            </ul>
          )
        }
      </Loader>
    </div>
  )
}

function EarlierDay({ handyman, onChange }: { handyman: SavedHandyman; onChange: () => void }) {
  const { isBusy, error, submit } = useSubmit()

  function handleClick() {
    submit(async () => {
      await api.post(`/saved/${handyman.id}`, { isSaved: true, isWaiting: false })
      onChange()
    })
  }

  return (
    <div role="status" className="bg-signal text-ink flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
      <p>
        <strong>Good news: {handyman.name} is free earlier.</strong>
        <br />
        {formatFreeDay(handyman.nextFreeDay)} instead of {formatFreeDay(handyman.earlierThan!)}
      </p>
      <div className="flex flex-wrap gap-2">
        <a href={`#/post-job?handyman=${handyman.id}`} className="btn-primary">Ask for an offer</a>
        <button disabled={isBusy} onClick={handleClick} className="btn-secondary">Got it</button>
      </div>
      <ErrorText message={error} />
    </div>
  )
}

export default SavedPage
