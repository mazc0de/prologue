/** Turns a PostgREST error into an Error whose message a person can act on. */
export function dataError(error: { code?: string; message: string }, overrides: Record<string, string> = {}): Error {
  if (error.code && overrides[error.code]) return new Error(overrides[error.code])
  if (error.code === '42501') return new Error('You don’t have permission to do that.')
  return new Error(error.message)
}
