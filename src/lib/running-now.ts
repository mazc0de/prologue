/** The newest Release per target: what runs where right now. Expects the log newest first. */
export function runningNow<T extends { target: string }>(releases: T[]): T[] {
  const seen = new Set<string>()
  return releases.filter((release) => {
    const key = release.target.trim().toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
