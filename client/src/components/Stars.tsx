const STARS = [1, 2, 3, 4, 5]

export function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="text-lg leading-none tracking-wide">
      <span className="text-amber-500">{'★'.repeat(rating)}</span>
      <span className="text-slate-300">{'★'.repeat(5 - rating)}</span>
    </span>
  )
}

type StarInputProps = {
  value: number
  onChange: (rating: number) => void
}

/** Real radio buttons underneath, so it also works with a keyboard. */
export function StarInput({ value, onChange }: StarInputProps) {
  return (
    <fieldset>
      <legend className="mb-1 font-semibold">Your rating</legend>
      <div className="flex gap-1">
        {STARS.map((star) => (
          <label key={star} className="cursor-pointer rounded text-4xl leading-none has-focus-visible:outline-2 has-focus-visible:outline-brand">
            <input
              type="radio"
              name="rating"
              value={star}
              checked={value === star}
              onChange={() => onChange(star)}
              required
              className="sr-only"
              aria-label={`${star} out of 5`}
            />
            <span className={star <= value ? 'text-amber-500' : 'text-slate-300'}>★</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
