import { createContext, use } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { AuthStatus } from '@/auth/auth-status'

export type AuthContextValue = {
  status: AuthStatus
  session: Session | null
  /** Set when the account check after sign-in failed (e.g. the database is unreachable). */
  error: Error | null
  retry: () => void
  signOut: () => Promise<void>
  /** Signed in through a password reset link: set a new password once fully signed in. */
  passwordRecovery: boolean
  finishPasswordRecovery: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export const recoveryCodeCountKey = (userId: string) => ['auth', 'recovery-code-count', userId] as const

export function useAuth() {
  const value = use(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

/** How many unused Recovery Codes the user holds. Changes only when codes are issued or used. */
export function useRecoveryCodeCount(userId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: recoveryCodeCountKey(userId ?? ''),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_unused_recovery_code_count')
      if (error) throw error
      return data
    },
    enabled: enabled && userId !== undefined,
    staleTime: Infinity,
  })
}
