import { cn } from 'cn'
import { PROJECT_ICONS, projectIconName } from '@/components/project-icons'

/**
 * A Project's icon. `tile` sets it on a soft square (cards, the Project header);
 * `plain` is the bare glyph (rail, search results), coloured by its parent.
 */
export function ProjectIcon({
  project,
  variant = 'plain',
  className,
}: {
  project: { id: string; icon: string | null }
  variant?: 'plain' | 'tile'
  className?: string
}) {
  const Icon = PROJECT_ICONS[projectIconName(project)]
  if (variant === 'plain') return <Icon aria-hidden className={className} />
  return (
    <span
      aria-hidden
      className={cn('grid size-9 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground', className)}
    >
      <Icon className="size-1/2" />
    </span>
  )
}
