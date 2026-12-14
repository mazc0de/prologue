import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { HttpError } from './http.ts'
import { sha256Hex } from './recovery-codes.ts'

/** Reads a key from the new `SUPABASE_*_KEYS` JSON ({ "default": "sb_..." }), else the legacy variable. */
function platformKey(keysVariable: string, legacyVariable: string): string {
  try {
    const keys = JSON.parse(Deno.env.get(keysVariable) ?? '{}') as Record<string, string>
    if (keys.default) return keys.default
  } catch {
    // Fall through to the legacy variable.
  }
  const legacy = Deno.env.get(legacyVariable)
  if (!legacy) throw new Error(`Neither ${keysVariable} nor ${legacyVariable} is set`)
  return legacy
}

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_ANON_KEY = platformKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
const SUPABASE_SERVICE_ROLE_KEY = platformKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')

export type Caller = {
  userId: string
  email: string
  aal: 'aal1' | 'aal2'
  token: string
  /** Acts as the caller: RLS applies. */
  db: SupabaseClient
}

/** The service role: bypasses RLS. Only for tables clients must never touch. */
export const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

export async function getCaller(req: Request): Promise<Caller> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) throw new HttpError(401, 'Sign in first')
  const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await db.auth.getClaims(token)
  if (error || !data?.claims?.sub) throw new HttpError(401, 'Sign in first')
  const claims = data.claims
  return {
    userId: claims.sub,
    email: String(claims.email ?? ''),
    aal: claims.aal === 'aal2' ? 'aal2' : 'aal1',
    token,
    db,
  }
}

export function requireAal2(caller: Caller) {
  if (caller.aal !== 'aal2') throw new HttpError(403, 'Enter your Authenticator Code first')
}

async function authFetch(path: string, token: string, init: RequestInit = {}) {
  return fetch(`${SUPABASE_URL}/auth/v1${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  })
}

/**
 * Checks a fresh Authenticator Code against the caller's linked authenticator, through Supabase Auth.
 * Each code is accepted once: a replayed code is refused even inside its 30-second window.
 */
export async function verifyAuthenticatorCode(caller: Caller, code: string): Promise<void> {
  if (!/^\d{6}$/.test(code)) throw new HttpError(400, 'Enter the 6-digit Authenticator Code')

  const userRes = await authFetch('/user', caller.token)
  if (!userRes.ok) throw new HttpError(401, 'Sign in first')
  const user = (await userRes.json()) as { factors?: { id: string; factor_type: string; status: string }[] }
  const factor = user.factors?.find((f) => f.factor_type === 'totp' && f.status === 'verified')
  if (!factor) throw new HttpError(403, 'Link an authenticator app first')

  // Claim the code before checking it, so two concurrent requests cannot both use it.
  const codeHash = await sha256Hex(`${caller.userId}:${code}`)
  await admin
    .from('authenticator_code_uses')
    .delete()
    .eq('user_id', caller.userId)
    .lt('used_at', new Date(Date.now() - 2 * 60_000).toISOString())
  const { error: claimError } = await admin
    .from('authenticator_code_uses')
    .insert({ user_id: caller.userId, code_hash: codeHash })
  if (claimError) throw new HttpError(403, 'That code was already used. Wait for the next one.')

  const challengeRes = await authFetch(`/factors/${factor.id}/challenge`, caller.token, { method: 'POST' })
  const challenge = (await challengeRes.json()) as { id?: string }
  const verifyRes = challengeRes.ok
    ? await authFetch(`/factors/${factor.id}/verify`, caller.token, {
        method: 'POST',
        body: JSON.stringify({ challenge_id: challenge.id, code }),
      })
    : challengeRes

  if (!verifyRes.ok) {
    // A wrong code does not burn the slot.
    await admin.from('authenticator_code_uses').delete().eq('user_id', caller.userId).eq('code_hash', codeHash)
    throw new HttpError(403, 'That Authenticator Code is not valid')
  }

  // Verifying issues a new session we do not need; end it so it does not linger.
  const verified = (await verifyRes.json()) as { access_token?: string }
  if (verified.access_token) {
    await authFetch('/logout?scope=local', verified.access_token, { method: 'POST' }).catch(() => undefined)
  }
}

/** The caller must be an Editor (or a Workspace Owner or Admin) on the Project. Same rule as RLS. */
export async function requireEditor(caller: Caller, projectId: string): Promise<void> {
  const { data, error } = await caller.db.rpc('my_project_role', { p_project_id: projectId })
  if (error) throw error
  if (data !== 'editor') throw new HttpError(403, 'Only Editors can do this')
}
