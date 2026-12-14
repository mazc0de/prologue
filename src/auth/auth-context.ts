import { createContext, use } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { AuthStatus } from '@/auth/auth-status'

export type AuthContextValue = {
  status: AuthStatus
  session: Session | null
  /** Set when the account check after sign-in failed (e.g. the database is unreachable). */
  error: Error | null
  retry: () => void
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export const recoveryCodeCountKey = (userId: string) => ['auth', 'recovery-code-count', userId] as const

export function useAuth() {
  const value = use(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
