import { useCallback, useEffect, useState } from 'react'
import { api, errorMessage } from '../api'

type State<T> = { path: string; data: T | null; error: string | null }

/**
 * Loads data when a component appears and again whenever the path changes.
 * With refreshMs it also reloads regularly, so both sides of a job stay in sync.
 */
export function useFetch<T>(path: string, refreshMs?: number) {
  const [state, setState] = useState<State<T>>({ path, data: null, error: null })
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((current) => current + 1), [])

  useEffect(() => {
    // If the path changes before the answer arrives, the old answer is ignored.
    let isCurrent = true
    api
      .get<T>(path)
      .then((data) => isCurrent && setState({ path, data, error: null }))
      .catch((error) => {
        if (!isCurrent) return
        // Keep showing what we have when only a refresh failed.
        setState((old) => (old.path === path && old.data ? old : { path, data: null, error: errorMessage(error) }))
      })
    return () => {
      isCurrent = false
    }
  }, [path, version])

  useEffect(() => {
    if (!refreshMs) return
    const timer = setInterval(reload, refreshMs)
    return () => clearInterval(timer)
  }, [refreshMs, reload])

  const isStale = state.path !== path
  return { data: isStale ? null : state.data, error: isStale ? null : state.error, reload }
}
