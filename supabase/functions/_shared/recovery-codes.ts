// Recovery Codes: shown once when the authenticator is linked, stored only as SHA-256 hashes.
// Each code carries about 50 bits of randomness, so a plain hash is enough.

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789' // no 0/o, 1/l/i
export const RECOVERY_CODE_COUNT = 10

export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  return Array.from({ length: count }, () => {
    const chars = randomChars(10)
    return `${chars.slice(0, 5)}-${chars.slice(5)}`
  })
}

/** Uniform over ALPHABET: bytes past the last full multiple of its length are rejected. */
function randomChars(length: number): string {
  const limit = 256 - (256 % ALPHABET.length)
  let out = ''
  while (out.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (byte < limit && out.length < length) out += ALPHABET[byte % ALPHABET.length]
    }
  }
  return out
}

/** Lower-case and strip spaces and dashes, so "ABCDE-FGHJK" and "abcde fghjk" match. */
export function normalizeRecoveryCode(code: string): string {
  return code.toLowerCase().replace(/[\s-]/g, '')
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function hashRecoveryCode(code: string): Promise<string> {
  return sha256Hex(normalizeRecoveryCode(code))
}
