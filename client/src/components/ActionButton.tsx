import type { ReactNode } from 'react'
import { api } from '../api'
import { useSubmit } from '../hooks/useSubmit'
import { ErrorText } from './Loader'

type ActionButtonProps = {
  path: string
  body?: object
  className?: string
  onDone: () => void
  children: ReactNode
}

/** A button that sends one request and shows the error if it fails. */
function ActionButton({ path, body, className = 'btn-secondary', onDone, children }: ActionButtonProps) {
  const { isBusy, error, submit } = useSubmit()

  function handleClick() {
    submit(async () => {
      await api.post(path, body)
      onDone()
    })
  }

  return (
    <div>
      <button type="button" disabled={isBusy} onClick={handleClick} className={className}>{children}</button>
      <ErrorText message={error} />
    </div>
  )
}

export default ActionButton
