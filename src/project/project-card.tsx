import { Link } from 'react-router'
import { cn } from 'cn'
import { PersonAvatar } from '@/components/person-avatar'
import { TaskTray } from '@/components/task-tray/task-tray'
import type { ProjectSummary } from '@/data/projects'

const MAX_AVATARS = 4

/** A Project on the Workspace home: same anatomy at the same scale, so twenty compare at a glance. */
export function ProjectCard({ workspaceId, project }: { workspaceId: string; project: ProjectSummary }) {
  const inactive = project.status === 'inactive'
  const extra = project.members.length - MAX_AVATARS
  return (
    <Link
      to={`/w/${workspaceId}/p/${project.id}`}
      className={cn(
        'group flex flex-col gap-3 rounded-lg border border-border bg-card p-4 outline-none transition-colors hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50',
        inactive && 'bg-muted/40 text-muted-foreground',
      )}
    >
      <div className="min-w-0">
        <div className="truncate font-semibold text-foreground group-hover:underline group-hover:underline-offset-4">
          {project.name}
        </div>
        <p className="mt-0.5 line-clamp-2 min-h-[2lh] text-small text-muted-foreground">
          {project.description || <span className="italic">No description</span>}
        </p>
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
    </Link>
  )
}
