import { cn } from 'cn'

/**
 * Where a Task sits on its Board, reduced to four growth stages:
 * 0 = first Column, 1 and 2 = Columns in between, 3 = the Done Column.
 */
export type TrayStage = 0 | 1 | 2 | 3

export type TrayCell = { id: string; title: string; stage: TrayStage }

const PAGE_TONES = ['bg-cell-0', 'bg-cell-1', 'bg-cell-2', 'bg-cell-3'] as const
const RAIL_TONES = ['bg-rail-cell-0', 'bg-rail-cell-1', 'bg-rail-cell-2', 'bg-rail-cell-3'] as const

type TaskTrayProps = {
  cells: readonly TrayCell[]
  tone?: 'page' | 'rail'
  size?: 'sm' | 'lg'
  /** Most cells drawn; the rest are summarised in the label. */
  max?: number
  className?: string
}

/** The signature move (DESIGN.md): one cell per Task, coloured by its Column stage. */
export function TaskTray({ cells, tone = 'page', size = 'sm', max = 12, className }: TaskTrayProps) {
  const open = cells.filter((cell) => cell.stage !== 3).length
  const shown = [...cells].sort((a, b) => a.stage - b.stage).slice(0, max)
  const tones = tone === 'rail' ? RAIL_TONES : PAGE_TONES
  return (
    <span
      role="img"
      aria-label={`${open} Open ${open === 1 ? 'Task' : 'Tasks'} of ${cells.length}`}
      className={cn(
        size === 'sm' ? 'flex gap-0.5' : 'grid grid-cols-6 gap-1',
        className,
      )}
    >
      {shown.map((cell) => (
        <span
          key={cell.id}
          title={cell.title}
          className={cn(
            tones[cell.stage],
            size === 'sm' ? 'size-[7px] rounded-[2px]' : 'aspect-square rounded-[5px]',
          )}
        />
      ))}
    </span>
  )
}
