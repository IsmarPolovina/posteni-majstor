import { useEffect, useState, type ReactNode } from 'react'
import type { CurrentUser } from '../../../shared/types.ts'
import { api } from '../api'
import { navigate } from '../hooks/useRoute'
import { AuthContext } from './AuthContext'

type AuthProviderProps = {
  children: ReactNode
}

function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // After a page refresh, ask the server who the session cookie belongs to.
  useEffect(() => {
    api
      .get<CurrentUser | null>('/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false))
  }, [])

  async function logOut() {
    await api.post('/auth/logout')
    setUser(null)
    navigate('/')
  }

  if (isLoading) return null
  return <AuthContext.Provider value={{ user, setUser, logOut }}>{children}</AuthContext.Provider>
}

export default AuthProvider
