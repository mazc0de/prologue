import { describe, expect, it } from 'vitest'
import { formatDay, timeAgo } from './time'

const now = Date.parse('2026-12-14T12:00:00Z')

describe('timeAgo', () => {
  it('says just now under a minute', () => {
    expect(timeAgo('2026-12-14T11:59:30Z', now)).toBe('just now')
  })
  it('uses the largest whole unit', () => {
    expect(timeAgo('2026-12-14T09:00:00Z', now)).toBe('3 hours ago')
    expect(timeAgo('2026-12-13T12:00:00Z', now)).toBe('yesterday')
  })
  it('falls back to a date past a month', () => {
    expect(timeAgo('2026-10-01T12:00:00Z', now)).toBe('Oct 1, 2026')
  })
})

describe('formatDay', () => {
  it('formats a calendar date without shifting it', () => {
    expect(formatDay('2026-01-01')).toBe('Jan 1, 2026')
    expect(formatDay('2026-12-31')).toBe('Dec 31, 2026')
  })
})
