import type { ReactNode } from 'react'

type FieldProps = {
  label: string
  hint?: string
  children: ReactNode
}

/** A label wrapped around an input, so screen readers connect the two. */
function Field({ label, hint, children }: FieldProps) {
  return (
    <label className="block">
      <span className="mb-1 block font-semibold text-slate-800">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-slate-600">{hint}</span>}
    </label>
  )
}

export default Field
