import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/lib/database.types'
import { dataError } from '@/data/errors'

export type TaskPriority = Database['public']['Enums']['task_priority']

export const boardKeys = {
  board: (projectId: string) => ['board', projectId] as const,
  labels: (projectId: string) => ['labels', projectId] as const,
}

export type BoardColumn = { id: string; name: string; position: number; is_done: boolean }
export type BoardTask = {
  id: string
  column_id: string
  title: string
  description: string
  assignee_id: string | null
  priority: TaskPriority
  due_date: string | null
  position: number
  created_at: string
  labelIds: string[]
}

/** A Project's Columns and Tasks, each in Board order. */
export function useBoard(projectId: string) {
  return useQuery({
    queryKey: boardKeys.board(projectId),
    queryFn: async () => {
      const [columns, tasks] = await Promise.all([
        supabase
          .from('board_columns')
          .select('id, name, position, is_done')
          .eq('project_id', projectId)
          .order('position'),
        supabase
          .from('tasks')
          .select('id, column_id, title, description, assignee_id, priority, due_date, position, created_at, task_labels(label_id)')
          .eq('project_id', projectId)
          .order('position'),
      ])
      if (columns.error) throw dataError(columns.error)
      if (tasks.error) throw dataError(tasks.error)
      return {
        columns: columns.data as BoardColumn[],
        tasks: tasks.data.map(({ task_labels, ...task }) => ({
          ...task,
          labelIds: task_labels.map((link) => link.label_id),
        })) as BoardTask[],
      }
    },
  })
}
