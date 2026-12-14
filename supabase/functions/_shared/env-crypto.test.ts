import { describe, expect, it } from 'vitest'
import { countVariables, fromByteaHex, importKey, openEnv, sealEnv, toByteaHex } from './env-crypto.ts'

const KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)))
const ENV_ID = '50000000-0000-0000-0000-000000000001'

describe('Env encryption', () => {
  it('round-trips contents', async () => {
    const key = await importKey(KEY)
    const sealed = await sealEnv(key, ENV_ID, 'API_URL=https://api.example.com\nSECRET=s3cr3t\n')
    expect(new TextDecoder().decode(sealed.ciphertext)).not.toContain('s3cr3t')
    await expect(openEnv(key, ENV_ID, sealed)).resolves.toBe('API_URL=https://api.example.com\nSECRET=s3cr3t\n')
  })

  it('uses a fresh IV each time', async () => {
    const key = await importKey(KEY)
    const a = await sealEnv(key, ENV_ID, 'A=1')
    const b = await sealEnv(key, ENV_ID, 'A=1')
    expect(toByteaHex(a.iv)).not.toBe(toByteaHex(b.iv))
  })

  it('refuses a ciphertext moved to another Env', async () => {
    const key = await importKey(KEY)
    const sealed = await sealEnv(key, ENV_ID, 'A=1')
    await expect(openEnv(key, '50000000-0000-0000-0000-000000000002', sealed)).rejects.toThrow()
  })

  it('refuses a key of the wrong length', async () => {
    await expect(importKey(btoa('short'))).rejects.toThrow(/32 bytes/)
  })

  it('round-trips bytea hex', () => {
    const bytes = new Uint8Array([0, 1, 127, 128, 255])
    expect(toByteaHex(bytes)).toBe('\\x00017f80ff')
    expect(fromByteaHex(toByteaHex(bytes))).toEqual(bytes)
  })
})

describe('countVariables', () => {
  it('counts KEY=value lines and skips comments and blanks', () => {
    const env = ['# Database', 'DATABASE_URL=postgres://x', '', 'export NODE_ENV=production', '  PORT = 3000', 'not a variable', '#COMMENTED=1'].join('\n')
    expect(countVariables(env)).toBe(3)
  })

  it('handles Windows line endings and empty input', () => {
    expect(countVariables('A=1\r\nB=2\r\n')).toBe(2)
    expect(countVariables('')).toBe(0)
  })
})
