import { forwardRef, type HTMLAttributes } from 'react'
import { MessageSquareIcon } from 'lucide-react'
import { cn } from 'cn'
import { PersonAvatar } from '@/components/person-avatar'
import type { BoardTask, Label } from '@/data/board'
import { DueDate, LabelChip, PriorityMark } from '@/board/task-meta'

type TaskCardProps = HTMLAttributes<HTMLDivElement> & {
  task: BoardTask
  labels: Map<string, Label>
  assigneeName: string | null
  done: boolean
  dragging?: boolean
  overlay?: boolean
}

/** A Task on the Board: title, Labels, then Priority, due date and Assignee. */
export const TaskCard = forwardRef<HTMLDivElement, TaskCardProps>(function TaskCard(
  { task, labels, assigneeName, done, dragging, overlay, className, ...props },
  ref,
) {
  const taskLabels = task.labelIds.map((id) => labels.get(id)).filter((label): label is Label => Boolean(label))
  const showPriority = task.priority === 'urgent' || task.priority === 'high'
  return (
    <div
      ref={ref}
      className={cn(
        'flex flex-col gap-2 rounded-lg border border-border bg-card p-3 text-left outline-none transition-[border-color,box-shadow] hover:border-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50',
        dragging && 'opacity-40',
        overlay && 'rotate-1 cursor-grabbing shadow-float',
        className,
      )}
      {...props}
    >
      <p className={cn('text-pretty break-words', done && 'text-muted-foreground')}>{task.title}</p>
      {taskLabels.length ? (
        <div className="flex flex-wrap gap-1">
          {taskLabels.map((label) => (
            <LabelChip key={label.id} label={label} />
          ))}
        </div>
      ) : null}
      {showPriority || task.due_date || task.commentCount || assigneeName ? (
        <div className="flex items-center gap-3">
          {showPriority ? <PriorityMark priority={task.priority} /> : null}
          {task.due_date ? <DueDate date={task.due_date} done={done} /> : null}
          {task.commentCount ? (
            <span className="flex items-center gap-1 text-small text-muted-foreground tabular-nums">
              <MessageSquareIcon className="size-3.5" aria-hidden />
              {task.commentCount}
              <span className="sr-only">{task.commentCount === 1 ? 'comment' : 'comments'}</span>
            </span>
          ) : null}
          {assigneeName ? (
            <span className="ml-auto" title={`Assignee: ${assigneeName}`}>
              <PersonAvatar name={assigneeName} className="size-6 text-[10px]" />
              <span className="sr-only">Assignee: {assigneeName}</span>
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
})
