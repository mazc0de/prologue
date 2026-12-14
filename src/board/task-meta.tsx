import { cn } from 'cn'
import type { Label, TaskPriority } from '@/data/board'
import { PRIORITIES, PRIORITY_NAMES, todayIso } from '@/board/priority'


const PRIORITY_TONES: Record<TaskPriority, string> = {
  urgent: 'text-destructive',
  high: 'text-warning',
  medium: 'text-muted-foreground',
  low: 'text-muted-foreground',
}

/** Priority as bars that fill with urgency, plus its name. */
export function PriorityMark({ priority, showName = true }: { priority: TaskPriority; showName?: boolean }) {
  const level = 4 - PRIORITIES.indexOf(priority)
  return (
    <span className={cn('inline-flex items-center gap-1 text-small font-medium', PRIORITY_TONES[priority])}>
      <span aria-hidden="true" className="inline-flex h-3 items-end gap-px">
        {[1, 2, 3, 4].map((bar) => (
          <span
            key={bar}
            className={cn('w-[3px] rounded-[1px] bg-current', bar > level && 'opacity-25')}
            style={{ height: `${bar * 25}%` }}
          />
        ))}
      </span>
      {showName ? PRIORITY_NAMES[priority] : <span className="sr-only">{PRIORITY_NAMES[priority]} Priority</span>}
    </span>
  )
}

export function LabelChip({ label, className }: { label: Label; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full border border-border px-2 py-px text-[12px] text-foreground',
        className,
      )}
    >
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: label.color }} />
      <span className="truncate">{label.name}</span>
    </span>
  )
}

const dueFormat = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' })

export function DueDate({ date, done }: { date: string; done: boolean }) {
  const overdue = !done && date < todayIso()
  return (
    <time
      dateTime={date}
      className={cn('text-small tabular-nums', overdue ? 'font-medium text-destructive' : 'text-muted-foreground')}
    >
      {overdue ? 'Overdue · ' : 'Due '}
      {dueFormat.format(new Date(`${date}T00:00:00`))}
    </time>
  )
}
