import type { ReactNode } from 'react'

type LoaderProps<T> = {
  data: T | null
  error: string | null
  children: (data: T) => ReactNode
}

/** Shows an error, a loading text, or the content once the data is there. */
function Loader<T>({ data, error, children }: LoaderProps<T>) {
  if (error) return <ErrorText message={error} />
  if (data === null) return <p className="mx-auto max-w-6xl px-4 py-10 text-slate-600">Loading…</p>
  return children(data)
}

export function ErrorText({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-red-800">
      {message}
    </p>
  )
}

export default Loader
