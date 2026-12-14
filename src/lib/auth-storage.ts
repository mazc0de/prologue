/*
 * Where the Supabase session lives (HANDOFF "Auth"):
 * - "Remember this device" checked: localStorage, for 30 days from sign-in.
 * - Unchecked: sessionStorage, so the session ends when the tab closes.
 */

export const REMEMBER_DAYS = 30
export const AUTH_STORAGE_KEY = 'prologue.auth'
const REMEMBER_UNTIL_KEY = 'prologue.remember-until'
const DAY_MS = 86_400_000

export type AuthStorage = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
  /** Call right before signing in, with the "Remember this device" choice. */
  setRemember(remember: boolean): void
}

function keysOf(storage: Storage): string[] {
  const keys: string[] = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (key !== null) keys.push(key)
  }
  return keys
}

export function createAuthStorage(local: Storage, session: Storage, now: () => number = Date.now): AuthStorage {
  /** The store holding the current session; forgets a remembered one once its 30 days are over. */
  function activeStore(): Storage {
    const until = local.getItem(REMEMBER_UNTIL_KEY)
    if (until === null) return session
    if (Number(until) > now()) return local
    local.removeItem(REMEMBER_UNTIL_KEY)
    for (const key of keysOf(local)) if (key.startsWith(AUTH_STORAGE_KEY)) local.removeItem(key)
    return session
  }

  return {
    getItem: (key) => activeStore().getItem(key),
    setItem(key, value) {
      const store = activeStore()
      const other = store === local ? session : local
      other.removeItem(key)
      store.setItem(key, value)
    },
    removeItem(key) {
      local.removeItem(key)
      session.removeItem(key)
    },
    setRemember(remember) {
      if (remember) local.setItem(REMEMBER_UNTIL_KEY, String(now() + REMEMBER_DAYS * DAY_MS))
      else local.removeItem(REMEMBER_UNTIL_KEY)
    },
  }
}
