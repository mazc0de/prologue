import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Database, TablesInsert } from '@/lib/database.types'
import { dataError } from '@/data/errors'

export type TaskPriority = Database['public']['Enums']['task_priority']

export const boardKeys = {
  board: (projectId: string) => ['board', projectId] as const,
  labels: (projectId: string) => ['labels', projectId] as const,
  /** Without a taskId: every Task's comments on the Board. */
  comments: (projectId: string, taskId?: string) =>
    (taskId ? ['task-comments', projectId, taskId] : ['task-comments', projectId]) as readonly string[],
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
  commentCount: number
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
          .select('id, column_id, title, description, assignee_id, priority, due_date, position, created_at, task_labels(label_id), task_comments(count)')
          .eq('project_id', projectId)
          .order('position'),
      ])
      if (columns.error) throw dataError(columns.error)
      if (tasks.error) throw dataError(tasks.error)
      return {
        columns: columns.data as BoardColumn[],
        tasks: tasks.data.map(({ task_labels, task_comments, ...task }) => ({
          ...task,
          labelIds: task_labels.map((link) => link.label_id),
          commentCount: task_comments[0]?.count ?? 0,
        })) as BoardTask[],
      }
    },
  })
}

// ---------------------------------------------------------------------------
// Realtime: any change on this Board refetches it (HANDOFF "Board updates in realtime")
// ---------------------------------------------------------------------------

const REALTIME_TABLES = ['tasks', 'board_columns', 'labels', 'task_labels', 'task_comments'] as const

export function useBoardRealtime(projectId: string) {
  const queryClient = useQueryClient()
  useEffect(() => {
    let timer: number | undefined
    // Coalesce bursts (a move touches one row, a label change several) into one refetch.
    const refresh = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: boardKeys.board(projectId) })
        void queryClient.invalidateQueries({ queryKey: boardKeys.labels(projectId) })
        void queryClient.invalidateQueries({ queryKey: boardKeys.comments(projectId) })
      }, 150)
    }
    let channel = supabase.channel(`board:${projectId}`)
    for (const table of REALTIME_TABLES) {
      channel = channel
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table, filter: `project_id=eq.${projectId}` }, refresh)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table, filter: `project_id=eq.${projectId}` }, refresh)
        // Deletes cannot be filtered by column; RLS still limits them to rows the user may see.
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table }, refresh)
    }
    channel.subscribe()
    return () => {
      window.clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [projectId, queryClient])
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

type Board = { columns: BoardColumn[]; tasks: BoardTask[] }

function useBoardMutation<Input>(
  projectId: string,
  run: (input: Input) => Promise<void>,
  /** Applies the change to the cached Board right away; rolled back if the request fails. */
  optimistic?: (board: Board, input: Input) => Board,
) {
  const queryClient = useQueryClient()
  const key = boardKeys.board(projectId)
  return useMutation({
    mutationFn: run,
    onMutate: async (input: Input) => {
      if (!optimistic) return undefined
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<Board>(key)
      if (previous) queryClient.setQueryData<Board>(key, optimistic(previous, input))
      return { previous }
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })
}

export function useCreateTask(projectId: string) {
  return useBoardMutation(projectId, async (input: { columnId: string; title: string; position: number }) => {
    const { error } = await supabase
      .from('tasks')
      .insert({ project_id: projectId, column_id: input.columnId, title: input.title.trim(), position: input.position })
    if (error) throw dataError(error)
  })
}

export type TaskChanges = Partial<
  Pick<BoardTask, 'title' | 'description' | 'assignee_id' | 'priority' | 'due_date' | 'column_id' | 'position'>
>

export function useUpdateTask(projectId: string) {
  return useBoardMutation(
    projectId,
    async ({ taskId, changes }: { taskId: string; changes: TaskChanges }) => {
      const { data, error } = await supabase.from('tasks').update(changes).eq('id', taskId).select('id')
      if (error) throw dataError(error)
      if (!data.length) throw new Error('Only Editors can change Tasks.')
    },
    (board, { taskId, changes }) => ({
      ...board,
      tasks: board.tasks
        .map((task) => (task.id === taskId ? { ...task, ...changes } : task))
        .sort((a, b) => a.position - b.position),
    }),
  )
}

export function useDeleteTask(projectId: string) {
  return useBoardMutation(
    projectId,
    async (taskId: string) => {
      const { error } = await supabase.from('tasks').delete().eq('id', taskId)
      if (error) throw dataError(error)
    },
    (board, taskId) => ({ ...board, tasks: board.tasks.filter((task) => task.id !== taskId) }),
  )
}

export function useSetTaskLabels(projectId: string) {
  return useBoardMutation(
    projectId,
    async ({ taskId, add, remove }: { taskId: string; add: string[]; remove: string[] }) => {
      if (remove.length) {
        const { error } = await supabase.from('task_labels').delete().eq('task_id', taskId).in('label_id', remove)
        if (error) throw dataError(error)
      }
      if (add.length) {
        // project_id is filled in by a trigger; clients may not set it (column grants).
        const rows = add.map((labelId) => ({ task_id: taskId, label_id: labelId })) as TablesInsert<'task_labels'>[]
        const { error } = await supabase.from('task_labels').insert(rows)
        if (error) throw dataError(error)
      }
    },
    (board, { taskId, add, remove }) => ({
      ...board,
      tasks: board.tasks.map((task) =>
        task.id === taskId
          ? { ...task, labelIds: [...task.labelIds.filter((id) => !remove.includes(id)), ...add] }
          : task,
      ),
    }),
  )
}

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------

export function useCreateColumn(projectId: string) {
  return useBoardMutation(projectId, async (input: { name: string; position: number }) => {
    const { error } = await supabase
      .from('board_columns')
      .insert({ project_id: projectId, name: input.name.trim(), position: input.position })
    if (error) throw dataError(error)
  })
}

export function useUpdateColumn(projectId: string) {
  return useBoardMutation(
    projectId,
    async ({ columnId, changes }: { columnId: string; changes: Partial<Pick<BoardColumn, 'name' | 'position'>> }) => {
      const { error } = await supabase.from('board_columns').update(changes).eq('id', columnId)
      if (error) throw dataError(error)
    },
    (board, { columnId, changes }) => ({
      ...board,
      columns: board.columns
        .map((column) => (column.id === columnId ? { ...column, ...changes } : column))
        .sort((a, b) => a.position - b.position),
    }),
  )
}

/** Makes a Column the Done Column; a Board has exactly one, so the old one is cleared first. */
export function useSetDoneColumn(projectId: string) {
  return useBoardMutation(
    projectId,
    async (columnId: string) => {
      const cleared = await supabase.from('board_columns').update({ is_done: false }).eq('project_id', projectId).eq('is_done', true)
      if (cleared.error) throw dataError(cleared.error)
      const { error } = await supabase.from('board_columns').update({ is_done: true }).eq('id', columnId)
      if (error) throw dataError(error)
    },
    (board, columnId) => ({
      ...board,
      columns: board.columns.map((column) => ({ ...column, is_done: column.id === columnId })),
    }),
  )
}

export function useDeleteColumn(projectId: string) {
  return useBoardMutation(projectId, async (columnId: string) => {
    const { error } = await supabase.from('board_columns').delete().eq('id', columnId)
    if (error) throw dataError(error, { '23503': 'Move or delete its Tasks first: a Column with Tasks can’t be deleted.' })
  })
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

export type Label = { id: string; name: string; color: string }

/** Label colours: muted, distinct from the green that means progress (DESIGN.md). */
export const LABEL_COLORS = ['#55605a', '#0969da', '#8250df', '#bf3989', '#9a6700', '#cf222e', '#1b7c83', '#6e5494'] as const

export function useLabels(projectId: string) {
  return useQuery({
    queryKey: boardKeys.labels(projectId),
    queryFn: async (): Promise<Label[]> => {
      const { data, error } = await supabase.from('labels').select('id, name, color').eq('project_id', projectId).order('name')
      if (error) throw dataError(error)
      return data
    },
  })
}

export function useSaveLabel(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (label: { id?: string; name: string; color: string }) => {
      const fields = { name: label.name.trim(), color: label.color }
      const result = label.id
        ? await supabase.from('labels').update(fields).eq('id', label.id).select('id, name, color').single()
        : await supabase.from('labels').insert({ ...fields, project_id: projectId }).select('id, name, color').single()
      if (result.error) throw dataError(result.error, { '23505': `A Label named “${fields.name}” already exists.` })
      return result.data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: boardKeys.labels(projectId) }),
  })
}

export function useDeleteLabel(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (labelId: string) => {
      const { error } = await supabase.from('labels').delete().eq('id', labelId)
      if (error) throw dataError(error)
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: boardKeys.labels(projectId) }),
        queryClient.invalidateQueries({ queryKey: boardKeys.board(projectId) }),
      ]),
  })
}
