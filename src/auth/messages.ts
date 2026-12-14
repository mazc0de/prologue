/** Supabase Auth messages rewritten for people, keyed by the error `code` or message. */
const MESSAGES: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match an account.',
  email_not_confirmed: 'Confirm your email first. Open the link we sent you.',
  weak_password: 'Use at least 8 characters, with both letters and digits.',
  over_email_send_rate_limit: 'Too many emails sent. Wait a minute, then try again.',
  over_request_rate_limit: 'Too many attempts. Wait a minute, then try again.',
  mfa_verification_failed: 'That code didn’t match. Codes change every 30 seconds; enter the current one.',
  mfa_challenge_expired: 'That code expired. Enter the current one.',
  same_password: 'Choose a password different from your current one.',
}

export function authErrorMessage(error: { code?: string; message: string }): Error {
  return new Error((error.code && MESSAGES[error.code]) || error.message)
}

/** Mirrors Supabase Auth's password rule (supabase/config.jsonc): 8+ characters, letters and digits. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return 'Use at least 8 characters.'
  if (!/[a-z]/i.test(password) || !/\d/.test(password)) return 'Use both letters and digits.'
  return null
}
