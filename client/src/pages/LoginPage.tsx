import { useState, type FormEvent } from 'react'
import type { CurrentUser } from '../../../shared/types.ts'
import { api } from '../api'
import Field from '../components/Field'
import { ErrorText } from '../components/Loader'
import { useAuth } from '../context/AuthContext'
import { navigate } from '../hooks/useRoute'
import { useSubmit } from '../hooks/useSubmit'

// Shortcuts for presenting. They are removed from the production build.
const DEMO_ACCOUNTS = ['amra', 'jelena', 'emir', 'goran']

function LoginPage() {
  const { setUser } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { isBusy, error, submit } = useSubmit()

  function fillDemo(account: string) {
    setEmail(`${account}@demo.ba`)
    setPassword('demo1234')
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    submit(async () => {
      setUser(await api.post<CurrentUser>('/auth/login', { email, password }))
      // On other pages the login form is shown in place, so just continue there.
      if (window.location.hash === '#/login') navigate('/my-jobs')
    })
  }

  return (
    <div className="page">
    <form onSubmit={handleSubmit} className="card mx-auto max-w-md space-y-4">
      <h1 className="text-3xl">Log in</h1>
      <Field label="Email">
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="field" />
      </Field>
      <Field label="Password">
        <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required className="field" />
      </Field>
      <ErrorText message={error} />
      <button disabled={isBusy} className="btn-primary w-full">Log in</button>
      {import.meta.env.DEV && (
        <p className="bg-brand-soft rounded-xl p-4 text-sm">
          Demo:{' '}
          {DEMO_ACCOUNTS.map((account) => (
            <button key={account} type="button" onClick={() => fillDemo(account)} className="link mr-3">{account}</button>
          ))}
        </p>
      )}
      <p>
        New here? <a href="#/register" className="link">Create an account</a>
      </p>
    </form>
    </div>
  )
}

export default LoginPage
