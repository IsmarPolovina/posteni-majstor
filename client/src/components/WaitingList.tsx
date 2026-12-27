import { Bell, BellRing } from 'lucide-react'
import type { HandymanSummary } from '../../../shared/types.ts'
import { api } from '../api'
import { useSubmit } from '../hooks/useSubmit'
import { ErrorText } from './Loader'

/** Asks to be told when an earlier day opens. The handyman is saved as well. */
function WaitingList({ handyman, onChange }: { handyman: HandymanSummary; onChange: () => void }) {
  const { isBusy, error, submit } = useSubmit()
  const { isWaiting } = handyman

  function handleClick() {
    submit(async () => {
      await api.post(`/saved/${handyman.id}`, { isSaved: true, isWaiting: !isWaiting })
      onChange()
    })
  }

  return (
    <div className="mt-5 space-y-3">
      <button disabled={isBusy} onClick={handleClick} className="btn-secondary">
        {isWaiting ? <BellRing aria-hidden className="text-brand size-5" /> : <Bell aria-hidden className="size-5" />}
        {isWaiting ? 'Stop waiting' : 'Tell me about an earlier day'}
      </button>
      {isWaiting && <p>You are on the waiting list. If an earlier day opens, you will see it under Saved.</p>}
      <ErrorText message={error} />
    </div>
  )
}

export default WaitingList
