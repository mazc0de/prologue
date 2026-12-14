import { describe, expect, it } from 'vitest'
import { AUTH_STORAGE_KEY, createAuthStorage, REMEMBER_DAYS } from './auth-storage'

class MemoryStorage implements Storage {
  private map = new Map<string, string>()
  get length() {
    return this.map.size
  }
  clear() {
    this.map.clear()
  }
  getItem(key: string) {
    return this.map.get(key) ?? null
  }
  key(index: number) {
    return [...this.map.keys()][index] ?? null
  }
  removeItem(key: string) {
    this.map.delete(key)
  }
  setItem(key: string, value: string) {
    this.map.set(key, value)
  }
}

function setup() {
  const local = new MemoryStorage()
  const session = new MemoryStorage()
  let time = 1_000_000
  const storage = createAuthStorage(local, session, () => time)
  return { local, session, storage, advanceDays: (days: number) => (time += days * 86_400_000) }
}

describe('auth storage', () => {
  it('keeps a session in sessionStorage when the device is not remembered', () => {
    const { local, session, storage } = setup()
    storage.setRemember(false)
    storage.setItem(AUTH_STORAGE_KEY, 'token')
    expect(session.getItem(AUTH_STORAGE_KEY)).toBe('token')
    expect(local.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })

  it('keeps a remembered session in localStorage for 30 days, then forgets it', () => {
    const { local, storage, advanceDays } = setup()
    storage.setRemember(true)
    storage.setItem(AUTH_STORAGE_KEY, 'token')
    expect(local.getItem(AUTH_STORAGE_KEY)).toBe('token')

    advanceDays(REMEMBER_DAYS - 1)
    expect(storage.getItem(AUTH_STORAGE_KEY)).toBe('token')

    advanceDays(2)
    expect(storage.getItem(AUTH_STORAGE_KEY)).toBeNull()
    expect(local.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })

  it('moves the session out of localStorage when signing in without remembering', () => {
    const { local, session, storage } = setup()
    storage.setRemember(true)
    storage.setItem(AUTH_STORAGE_KEY, 'old')
    storage.setRemember(false)
    storage.setItem(AUTH_STORAGE_KEY, 'new')
    expect(local.getItem(AUTH_STORAGE_KEY)).toBeNull()
    expect(session.getItem(AUTH_STORAGE_KEY)).toBe('new')
  })

  it('removes from both stores', () => {
    const { local, session, storage } = setup()
    local.setItem(AUTH_STORAGE_KEY, 'a')
    session.setItem(AUTH_STORAGE_KEY, 'b')
    storage.removeItem(AUTH_STORAGE_KEY)
    expect(local.length + session.length).toBe(0)
  })
})
