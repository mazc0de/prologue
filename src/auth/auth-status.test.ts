import type { Session } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { authStatus } from './auth-status'

function jwt(claims: object) {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `${encode({ alg: 'ES256' })}.${encode(claims)}.signature`
}

function session(aal: 'aal1' | 'aal2', factors: Array<{ status: 'verified' | 'unverified' }> = []): Session {
  return {
    access_token: jwt({ sub: 'u1', aal }),
    user: { id: 'u1', factors: factors.map((f, i) => ({ id: `f${i}`, factor_type: 'totp', ...f })) },
  } as unknown as Session
}

describe('authStatus', () => {
  it('waits for the stored session', () => {
    expect(authStatus(undefined, undefined)).toBe('loading')
  })

  it('is signed out without a session', () => {
    expect(authStatus(null, undefined)).toBe('signed-out')
  })

  it('asks a password-only session without an authenticator to link one', () => {
    expect(authStatus(session('aal1'), undefined)).toBe('needs-authenticator')
    expect(authStatus(session('aal1', [{ status: 'unverified' }]), undefined)).toBe('needs-authenticator')
  })

  it('asks a password-only session with an authenticator for the code', () => {
    expect(authStatus(session('aal1', [{ status: 'verified' }]), undefined)).toBe('needs-code')
  })

  it('sends an aal2 session without Recovery Codes to get them', () => {
    expect(authStatus(session('aal2', [{ status: 'verified' }]), undefined)).toBe('loading')
    expect(authStatus(session('aal2', [{ status: 'verified' }]), 0)).toBe('needs-recovery-codes')
    expect(authStatus(session('aal2', [{ status: 'verified' }]), 10)).toBe('ready')
  })
})
