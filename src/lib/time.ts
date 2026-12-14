const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const absolute = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' })
const absoluteTime = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
]

/** "3 days ago", "in 2 hours", "just now"; past a month, a date. */
export function timeAgo(iso: string, now = Date.now()): string {
  const diff = new Date(iso).getTime() - now
  if (Math.abs(diff) > 30 * 86_400_000) return absolute.format(new Date(iso))
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms) return relative.format(Math.round(diff / ms), unit)
  }
  return 'just now'
}

export const formatDate = (iso: string) => absolute.format(new Date(iso))
export const formatDateTime = (iso: string) => absoluteTime.format(new Date(iso))
