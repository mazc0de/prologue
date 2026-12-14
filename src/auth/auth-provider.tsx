import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { authStatus, sessionAal } from '@/auth/auth-status'
import { AuthContext, useRecoveryCodeCount, type AuthContextValue } from '@/auth/auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  const isAal2 = session ? sessionAal(session).current === 'aal2' : false

  const recoveryCodes = useRecoveryCodeCount(userId, isAal2)

  const value = useMemo<AuthContextValue>(() => {
    const failed = isAal2 && recoveryCodes.isError
    return {
      status: failed ? 'loading' : authStatus(session, recoveryCodes.data),
      session: session ?? null,
      error: failed ? recoveryCodes.error : null,
      retry: () => void recoveryCodes.refetch(),
      signOut: async () => {
        await supabase.auth.signOut({ scope: 'local' })
        queryClient.clear()
      },
    }
  }, [session, isAal2, recoveryCodes, queryClient])

  return <AuthContext value={value}>{children}</AuthContext>
}
