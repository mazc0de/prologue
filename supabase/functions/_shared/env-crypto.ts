// Env contents are encrypted with AES-256-GCM before they reach the database (ADR 0002).
// The Env id is bound as additional data, so a ciphertext cannot be moved to another Env.
// Pure Web Crypto: runs in Deno (Edge Functions) and Node (tests).

export const KEY_VERSION = 1

export type Sealed = { ciphertext: Uint8Array; iv: Uint8Array; keyVersion: number }

export async function importKey(base64Key: string): Promise<CryptoKey> {
  const raw = fromBase64(base64Key)
  if (raw.byteLength !== 32) throw new Error('ENV_ENCRYPTION_KEY must be 32 bytes, base64-encoded')
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

export async function sealEnv(key: CryptoKey, envId: string, plaintext: string): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(envId) },
    key,
    new TextEncoder().encode(plaintext),
  )
  return { ciphertext: new Uint8Array(ciphertext), iv, keyVersion: KEY_VERSION }
}

export async function openEnv(key: CryptoKey, envId: string, sealed: Pick<Sealed, 'ciphertext' | 'iv'>): Promise<string> {
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: sealed.iv, additionalData: new TextEncoder().encode(envId) },
    key,
    sealed.ciphertext,
  )
  return new TextDecoder().decode(plaintext)
}

/** Number of variables in `.env` text: non-empty, non-comment lines of the form KEY=value. */
export function countVariables(content: string): number {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
    .filter((line) => /^(export\s+)?[A-Za-z_][A-Za-z0-9_.-]*\s*=/.test(line)).length
}

/** Postgres bytea travels through PostgREST as `\x`-prefixed hex. */
export function toByteaHex(bytes: Uint8Array): string {
  return '\\x' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function fromByteaHex(value: string): Uint8Array {
  const hex = value.startsWith('\\x') ? value.slice(2) : value
  if (hex.length % 2 !== 0 || /[^0-9a-f]/i.test(hex)) throw new Error('Invalid bytea hex')
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  return out
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value.trim())
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

let cachedKey: Promise<CryptoKey> | undefined

/** The Env encryption key from function secrets (ENV_ENCRYPTION_KEY). Deno only. */
export function envKey(): Promise<CryptoKey> {
  // @ts-ignore: Deno global, absent in Node tests
  cachedKey ??= importKey(Deno.env.get('ENV_ENCRYPTION_KEY') ?? '')
  return cachedKey
}
