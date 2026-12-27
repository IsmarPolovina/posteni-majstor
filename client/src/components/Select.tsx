type SelectProps<T extends string> = {
  value: T | ''
  options: readonly T[]
  onChange: (value: T | '') => void
  placeholder: string
  required?: boolean
}

function Select<T extends string>({ value, options, onChange, placeholder, required }: SelectProps<T>) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T | '')} required={required} className="field">
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  )
}

export default Select
