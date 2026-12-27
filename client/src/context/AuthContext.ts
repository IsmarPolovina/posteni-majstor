import { createContext, useContext } from 'react'
import type { CurrentUser } from '../../../shared/types.ts'

export type AuthContextType = {
  user: CurrentUser | null
  setUser: (user: CurrentUser | null) => void
  logOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextType | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside AuthProvider')
  return auth
}
