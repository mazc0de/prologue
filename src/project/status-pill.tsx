import { cn } from 'cn'
import type { ProjectStatus } from '@/data/projects'

export function StatusPill({ status }: { status: ProjectStatus }) {
  const active = status === 'active'
  return (
    <span
      className={cn(
        'inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-small font-medium',
        active ? 'bg-status-active-bg text-status-active' : 'bg-muted text-muted-foreground',
      )}
    >
      {active ? 'Active' : 'Inactive'}
    </span>
  )
}
