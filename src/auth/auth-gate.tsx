import { Navigate, Outlet, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/auth/auth-context'
import { AuthLayout } from '@/auth/auth-layout'
import { EnterCode } from '@/auth/enter-code'
import { RecoveryCodesSetup } from '@/auth/recovery-codes'
import { SetupAuthenticator } from '@/auth/setup-authenticator'
import { SignIn } from '@/auth/sign-in'
import { SignUp } from '@/auth/sign-up'

const AUTH_PATHS = new Set(['/sign-in', '/sign-up'])

/**
 * Renders the sign-in step the visitor is on, in place, so a deep link survives signing in.
 * Only a fully signed-in user (aal2, with Recovery Codes) reaches the routes inside.
 */
export function AuthGate() {
  const { status, error, retry, signOut } = useAuth()
  const { pathname } = useLocation()

  if (error) {
    return (
      <AuthLayout title="Prologue can’t reach its database" description={error.message}>
        <div className="flex gap-2">
          <Button onClick={retry}>Try again</Button>
          <Button variant="outline" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </AuthLayout>
    )
  }

  switch (status) {
    case 'loading':
      return <div className="min-h-dvh bg-background" aria-busy="true" />
    case 'signed-out':
      return pathname === '/sign-up' ? <SignUp /> : <SignIn />
    case 'needs-authenticator':
      return <SetupAuthenticator />
    case 'needs-code':
      return <EnterCode />
    case 'needs-recovery-codes':
      return <RecoveryCodesSetup />
    case 'ready':
      return AUTH_PATHS.has(pathname) ? <Navigate to="/" replace /> : <Outlet />
  }
}
