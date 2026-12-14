import { describe, expect, it } from 'vitest'
import { generateRecoveryCodes, hashRecoveryCode, normalizeRecoveryCode } from './recovery-codes.ts'

describe('Recovery Codes', () => {
  it('generates ten distinct, readable codes', () => {
    const codes = generateRecoveryCodes()
    expect(codes).toHaveLength(10)
    expect(new Set(codes).size).toBe(10)
    for (const code of codes) expect(code).toMatch(/^[a-hj-km-np-z2-9]{5}-[a-hj-km-np-z2-9]{5}$/)
  })

  it('matches however the user types it', async () => {
    expect(normalizeRecoveryCode(' ABCDE-fghjk ')).toBe('abcdefghjk')
    expect(await hashRecoveryCode('ABCDE FGHJK')).toBe(await hashRecoveryCode('abcde-fghjk'))
  })

  it('stores a hash, not the code', async () => {
    const hash = await hashRecoveryCode('abcde-fghjk')
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hash).not.toContain('abcde')
  })
})
