import { useState } from 'react'
import { errorMessage } from '../api'

/** Runs an action once at a time and remembers its error message. */
export function useSubmit() {
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(action: () => Promise<void>) {
    setIsBusy(true)
    setError(null)
    try {
      await action()
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setIsBusy(false)
    }
  }

  return { isBusy, error, submit }
}
