import type { TrayCell, TrayStage } from '@/components/task-tray/task-tray'

type Column = { id: string; position: number; is_done: boolean }
type Task = { id: string; title: string; column_id: string }

/**
 * Maps each Column to a tray stage (DESIGN.md "Task tray"): the first Column is 0, the Done Column
 * is 3, and the Columns in between split into 1 (earlier half) and 2 (later half).
 */
export function columnStages(columns: readonly Column[]): Map<string, TrayStage> {
  const stages = new Map<string, TrayStage>()
  const ordered = [...columns].sort((a, b) => a.position - b.position)
  const working = ordered.filter((column) => !column.is_done)
  working.forEach((column, index) => {
    if (index === 0) stages.set(column.id, 0)
    else stages.set(column.id, index <= (working.length - 1) / 2 ? 1 : 2)
  })
  for (const column of ordered) if (column.is_done) stages.set(column.id, 3)
  return stages
}

export function trayCells(columns: readonly Column[], tasks: readonly Task[]): TrayCell[] {
  const stages = columnStages(columns)
  return tasks.map((task) => ({ id: task.id, title: task.title, stage: stages.get(task.column_id) ?? 0 }))
}

export const openTaskCount = (cells: readonly TrayCell[]) => cells.filter((cell) => cell.stage !== 3).length
