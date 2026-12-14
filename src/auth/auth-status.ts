import type { Session } from '@supabase/supabase-js'

/**
 * Where a visitor is in the sign-in sequence. Only `ready` reaches the app: every data rule needs
 * an aal2 session (HANDOFF "Decisions made during the build").
 */
export type AuthStatus =
  | 'loading'
  | 'signed-out'
  /** Signed in with a password, no authenticator linked yet (new account, or after a reset). */
  | 'needs-authenticator'
  /** Signed in with a password, waiting for the Authenticator Code. */
  | 'needs-code'
  /** Fully signed in, but holds no unused Recovery Codes. */
  | 'needs-recovery-codes'
  | 'ready'

type JwtClaims = { aal?: string }

function decodeClaims(accessToken: string): JwtClaims {
  try {
    const payload = accessToken.split('.')[1] ?? ''
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '='))
    return JSON.parse(json) as JwtClaims
  } catch {
    return {}
  }
}

/** The session's level, and whether a verified authenticator exists (read locally, no request). */
export function sessionAal(session: Session) {
  const current = decodeClaims(session.access_token).aal === 'aal2' ? 'aal2' : 'aal1'
  const hasAuthenticator = (session.user.factors ?? []).some(
    (factor) => factor.factor_type === 'totp' && factor.status === 'verified',
  )
  return { current, hasAuthenticator } as const
}

export function authStatus(
  session: Session | null | undefined,
  /** Unused Recovery Codes; `undefined` while loading. Only asked for at aal2. */
  recoveryCodeCount: number | undefined,
): AuthStatus {
  if (session === undefined) return 'loading'
  if (session === null) return 'signed-out'
  const aal = sessionAal(session)
  if (aal.current === 'aal1') return aal.hasAuthenticator ? 'needs-code' : 'needs-authenticator'
  if (recoveryCodeCount === undefined) return 'loading'
  return recoveryCodeCount === 0 ? 'needs-recovery-codes' : 'ready'
}
