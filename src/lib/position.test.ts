import { describe, expect, it } from 'vitest'
import { positionAt, positionBetween } from './position'

describe('positionBetween', () => {
  it('starts an empty list', () => {
    expect(positionBetween(undefined, undefined)).toBe(1024)
  })
  it('goes before the first and after the last', () => {
    expect(positionBetween(undefined, 1024)).toBe(0)
    expect(positionBetween(2048, undefined)).toBe(3072)
  })
  it('splits a gap', () => {
    expect(positionBetween(1024, 2048)).toBe(1536)
  })
})

describe('positionAt', () => {
  it('places an item at an index among the others', () => {
    expect(positionAt([1024, 2048, 3072], 0)).toBe(0)
    expect(positionAt([1024, 2048, 3072], 1)).toBe(1536)
    expect(positionAt([1024, 2048, 3072], 3)).toBe(4096)
    expect(positionAt([], 0)).toBe(1024)
  })
})
