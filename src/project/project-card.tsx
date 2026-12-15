import { Link } from 'react-router'
import { CheckIcon } from 'lucide-react'
import { cn } from 'cn'
import { ProjectIcon } from '@/components/project-icon'
import { PersonAvatar } from '@/components/person-avatar'
import { TaskTray } from '@/components/task-tray/task-tray'
import type { ProjectSummary } from '@/data/projects'

const MAX_AVATARS = 4

const CARD =
  'group flex flex-col gap-3 rounded-lg border border-border bg-card p-4 text-left outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50'

/**
 * A Project on the Workspace home: same anatomy at the same scale, so twenty compare at a glance.
 * In selection mode (`onToggle`) the card is a checkbox instead of a link.
 */
export function ProjectCard({
  workspaceId,
  project,
  selected,
  onToggle,
}: {
  workspaceId: string
  project: ProjectSummary
  selected?: boolean
  onToggle?: () => void
}) {
  const inactive = project.status === 'inactive'
  const className = cn(CARD, inactive && 'bg-muted/40 text-muted-foreground', selected && 'border-primary ring-1 ring-primary hover:border-primary')
  if (onToggle) {
    return (
      // A div, not a button: the card body holds block content, which a button may not contain.
      <div
        role="checkbox"
        tabIndex={0}
        aria-checked={selected}
        aria-label={project.name}
        onClick={onToggle}
        onKeyDown={(event) => {
          if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault()
            onToggle()
          }
        }}
        className={cn(className, 'relative cursor-pointer select-none')}
      >
        <span
          aria-hidden
          className={cn(
            'absolute top-3 right-3 grid size-5 place-items-center rounded border border-muted-foreground/70 bg-card',
            selected && 'border-primary bg-primary text-primary-foreground',
          )}
        >
          {selected ? <CheckIcon className="size-3.5" /> : null}
        </span>
        <CardBody project={project} inactive={inactive} />
      </div>
    )
  }
  return (
    <Link to={`/w/${workspaceId}/p/${project.id}`} className={className}>
      <CardBody project={project} inactive={inactive} />
    </Link>
  )
}

function CardBody({ project, inactive }: { project: ProjectSummary; inactive: boolean }) {
  const extra = project.members.length - MAX_AVATARS
  return (
    <>
      <div className="flex min-w-0 items-start gap-3 pr-7">
        <ProjectIcon project={project} variant="tile" className={cn(inactive && 'opacity-60')} />
        <div className="min-w-0">
          <div className="truncate font-semibold text-foreground group-hover:underline group-hover:underline-offset-4">
            {project.name}
          </div>
          <p className="mt-0.5 line-clamp-2 min-h-[2lh] text-small text-muted-foreground">
            {project.description || <span className="italic">No description</span>}
          </p>
        </div>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-small">
            <span className="font-semibold text-foreground tabular-nums">{project.openTasks}</span>{' '}
            <span className="text-muted-foreground">Open {project.openTasks === 1 ? 'Task' : 'Tasks'}</span>
          </div>
          <TaskTray cells={project.cells} max={24} className={cn('mt-1.5 flex-wrap', inactive && 'opacity-60')} />
        </div>
        {project.members.length ? (
          <div className="flex shrink-0 -space-x-1.5" aria-label={`${project.members.length} Project Members`}>
            {project.members.slice(0, MAX_AVATARS).map((member) => (
              <PersonAvatar key={member.userId} name={member.name} className="size-6 text-[10px] ring-2 ring-card" />
            ))}
            {extra > 0 ? (
              <span className="inline-grid size-6 place-items-center rounded-full bg-muted text-[10px] font-semibold ring-2 ring-card">
                +{extra}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  )
}
