/*
 * A password reset link signs the user in with a recovery session. Remember that across reloads (per
 * tab) until they set a new password, so AuthGate shows that step once they've entered their code.
 */

const KEY = 'prologue.password-recovery'

/** Reads the reset link's `type=recovery` before Supabase consumes the URL. Call before createClient. */
export function markPasswordRecoveryFromUrl() {
  if (/(^#|&)type=recovery(&|$)/.test(window.location.hash)) window.sessionStorage.setItem(KEY, '1')
}

export const isPasswordRecovery = () => window.sessionStorage.getItem(KEY) === '1'

export function setPasswordRecovery(on: boolean) {
  if (on) window.sessionStorage.setItem(KEY, '1')
  else window.sessionStorage.removeItem(KEY)
}
