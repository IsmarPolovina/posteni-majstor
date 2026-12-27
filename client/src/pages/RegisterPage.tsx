import { useState, type FormEvent } from 'react'
import { CATEGORIES, CITY_NAMES, type Category, type City } from '../../../shared/constants.ts'
import type { Address, CurrentUser, Role } from '../../../shared/types.ts'
import { api } from '../api'
import AddressFields from '../components/AddressFields'
import Field from '../components/Field'
import { ErrorText } from '../components/Loader'
import Select from '../components/Select'
import { useAuth } from '../context/AuthContext'
import { navigate } from '../hooks/useRoute'
import { useSubmit } from '../hooks/useSubmit'

const ROLES: { value: Role; label: string }[] = [
  { value: 'customer', label: 'I need a handyman' },
  { value: 'handyman', label: 'I am a handyman' },
]

function RegisterPage() {
  const { setUser } = useAuth()
  const { isBusy, error, submit } = useSubmit()
  const [role, setRole] = useState<Role>('customer')
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', bio: '' })
  const [city, setCity] = useState<City | ''>('')
  const [address, setAddress] = useState<Address>({ street: '', floor: '', apartment: '', note: '' })
  const [categories, setCategories] = useState<Category[]>([])

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function toggleCategory(category: Category) {
    setCategories((current) =>
      current.includes(category) ? current.filter((item) => item !== category) : [...current, category],
    )
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      setUser(await api.post<CurrentUser>('/auth/register', { ...form, role, city, address, categories }))
      navigate(role === 'customer' ? '/post-job' : '/jobs')
    })
  }

  return (
    <div className="page">
    <form onSubmit={handleSubmit} className="card mx-auto max-w-xl space-y-4">
      <h1 className="text-3xl">Create an account</h1>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Account type</legend>
        {ROLES.map(({ value, label }) => (
          <label key={value} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-300 p-3 font-semibold has-checked:border-brand has-checked:bg-brand-soft">
            <input type="radio" name="role" checked={role === value} onChange={() => setRole(value)} className="accent-brand" />
            {label}
          </label>
        ))}
      </fieldset>

      <Field label="Full name">
        <input autoComplete="name" value={form.name} onChange={(e) => update('name', e.target.value)} minLength={2} maxLength={60} required className="field" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="City">
          <Select value={city} options={CITY_NAMES} onChange={setCity} placeholder="Choose your city" required />
        </Field>
        <Field label="Phone" hint="Shared only after an offer is accepted.">
          <input type="tel" autoComplete="tel" placeholder="061 123 456" value={form.phone} onChange={(e) => update('phone', e.target.value)} required className="field" />
        </Field>
      </div>
      <Field label="Email">
        <input type="email" autoComplete="email" value={form.email} onChange={(e) => update('email', e.target.value)} required className="field" />
      </Field>
      <Field label="Password" hint="At least 8 characters.">
        <input type="password" autoComplete="new-password" value={form.password} onChange={(e) => update('password', e.target.value)} minLength={8} maxLength={100} required className="field" />
      </Field>

      {role === 'customer' && <AddressFields address={address} onChange={setAddress} />}
      {role === 'handyman' && (
        <>
          <fieldset>
            <legend className="mb-2 font-semibold">Services you offer</legend>
            <div className="grid grid-cols-2 gap-2">
              {CATEGORIES.map((category) => (
                <label key={category} className="flex items-center gap-2">
                  <input type="checkbox" checked={categories.includes(category)} onChange={() => toggleCategory(category)} className="size-4 accent-brand" />
                  {category}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="About you">
            <textarea value={form.bio} onChange={(e) => update('bio', e.target.value)} minLength={10} maxLength={500} rows={3} required placeholder="Your experience and how you work" className="field" />
          </Field>
        </>
      )}

      <ErrorText message={error} />
      <button disabled={isBusy} className="btn-primary w-full">Create account</button>
      <p className="text-sm text-slate-600">
        We remember which accounts use this browser, to stop people from reviewing themselves.
      </p>
    </form>
    </div>
  )
}

export default RegisterPage
