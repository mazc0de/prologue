import { describe, expect, it } from 'vitest'
import { runningNow } from './running-now'

describe('runningNow', () => {
  it('keeps the newest Release per target, ignoring case and spaces', () => {
    const log = [
      { id: '3', target: 'Production' },
      { id: '2', target: 'staging' },
      { id: '1', target: ' production ' },
    ]
    expect(runningNow(log).map((release) => release.id)).toEqual(['3', '2'])
  })
})
