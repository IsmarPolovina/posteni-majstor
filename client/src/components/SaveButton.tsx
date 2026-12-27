import { Heart } from 'lucide-react'
import { useState } from 'react'
import type { HandymanSummary } from '../../../shared/types.ts'
import { api } from '../api'
import { useSubmit } from '../hooks/useSubmit'

type SaveButtonProps = {
  handyman: HandymanSummary
  /** On cards there is only room for the heart. */
  iconOnly?: boolean
  onChange?: () => void
}

function SaveButton({ handyman, iconOnly = false, onChange }: SaveButtonProps) {
  const [isSaved, setIsSaved] = useState(handyman.isSaved)
  const { isBusy, error, submit } = useSubmit()

  function handleClick() {
    submit(async () => {
      await api.post(`/saved/${handyman.id}`, { isSaved: !isSaved, isWaiting: false })
      setIsSaved(!isSaved)
      onChange?.()
    })
  }

  return (
    <button
      disabled={isBusy}
      onClick={handleClick}
      aria-pressed={isSaved}
      aria-label={iconOnly ? `Save ${handyman.name}` : undefined}
      title={error ?? (isSaved ? 'Remove from saved' : 'Save for later')}
      className={iconOnly ? 'rounded-xl p-2 hover:bg-slate-100' : 'btn-secondary'}
    >
      <Heart aria-hidden className={`size-5 ${isSaved ? 'fill-red-600 text-red-600' : 'text-slate-500'}`} />
      {!iconOnly && (error ? 'Try again' : isSaved ? 'Saved' : 'Save')}
    </button>
  )
}

export default SaveButton
