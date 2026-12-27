import { useEffect, useState } from 'react'

export type Route = {
  /** "#/jobs/5?x=1" becomes ["jobs", "5"] */
  parts: string[]
  query: URLSearchParams
}

function readRoute(): Route {
  const [path, query] = window.location.hash.replace(/^#\/?/, '').split('?')
  return { parts: path.split('/').filter(Boolean), query: new URLSearchParams(query) }
}

export function navigate(path: string) {
  window.location.hash = path
}

/** A tiny router: re-renders the app when the part after # in the URL changes. */
export function useRoute() {
  const [route, setRoute] = useState(readRoute)

  useEffect(() => {
    function handleChange() {
      setRoute(readRoute())
    }
    window.addEventListener('hashchange', handleChange)
    return () => window.removeEventListener('hashchange', handleChange)
  }, [])

  // Runs after the new page is on the screen.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route])

  return route
}
