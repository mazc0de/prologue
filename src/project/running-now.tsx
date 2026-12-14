import type { Release } from '@/data/releases'
import { formatDay } from '@/lib/time'

/** One card per target with the version it runs. */
export function RunningNow({ releases, compact }: { releases: Release[]; compact?: boolean }) {
  return (
    <ul className={compact ? 'flex flex-col gap-2' : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3'}>
      {releases.map((release) => (
        <li
          key={release.id}
          className={compact ? 'flex items-baseline justify-between gap-3' : 'rounded-lg border border-border bg-card px-4 py-3'}
        >
          <span className={compact ? 'min-w-0 truncate' : 'block text-small text-muted-foreground'}>{release.target}</span>
          <span className={compact ? 'shrink-0 font-mono text-[13px] font-medium' : 'mt-0.5 block font-mono text-lg font-semibold'}>
            {release.version}
          </span>
          {compact ? null : <span className="mt-0.5 block text-small text-muted-foreground">since {formatDay(release.released_on)}</span>}
        </li>
      ))}
    </ul>
  )
}
