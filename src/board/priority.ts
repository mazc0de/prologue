import type { TaskPriority } from '@/data/board'

export const PRIORITIES: TaskPriority[] = ['urgent', 'high', 'medium', 'low']

export const PRIORITY_NAMES: Record<TaskPriority, string> = { urgent: 'Urgent', high: 'High', medium: 'Medium', low: 'Low' }

/** Today as YYYY-MM-DD in the user's time zone, to compare with a Task's due date. */
export function todayIso(): string {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}
