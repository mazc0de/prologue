import { createClient } from '@supabase/supabase-js'
import { AUTH_STORAGE_KEY, createAuthStorage } from '@/lib/auth-storage'
import type { Database } from '@/lib/database.types'
import { markPasswordRecoveryFromUrl } from '@/lib/password-recovery'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!url || !publishableKey) {
  throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local (see .env.example).')
}

markPasswordRecoveryFromUrl()

export const authStorage = createAuthStorage(window.localStorage, window.sessionStorage)

export const supabase = createClient<Database>(url, publishableKey, {
  auth: {
    storage: authStorage,
    storageKey: AUTH_STORAGE_KEY,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
