import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { TablesInsert } from '@/lib/database.types'
import { boardKeys } from '@/data/board'
import { dataError } from '@/data/errors'

export type TaskComment = {
  id: string
  author_id: string | null
  body: string
  created_at: string
  updated_at: string
  author: { email: string; display_name: string } | null
}

/** A Task's comments, oldest first. */
export function useTaskComments(projectId: string, taskId: string) {
  return useQuery({
    queryKey: boardKeys.comments(projectId, taskId),
    queryFn: async (): Promise<TaskComment[]> => {
      const { data, error } = await supabase
        .from('task_comments')
        .select('id, author_id, body, created_at, updated_at, author:profiles(email, display_name)')
        .eq('task_id', taskId)
        .order('created_at')
      if (error) throw dataError(error)
      return data
    },
  })
}

function useCommentMutation<Input>(projectId: string, taskId: string, run: (input: Input) => Promise<void>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: run,
    onSettled: () => {
      // The Board shows a comment count on each Task card.
      void queryClient.invalidateQueries({ queryKey: boardKeys.board(projectId) })
      return queryClient.invalidateQueries({ queryKey: boardKeys.comments(projectId, taskId) })
    },
  })
}

export function useAddComment(projectId: string, taskId: string) {
  return useCommentMutation(projectId, taskId, async (body: string) => {
    // project_id and author_id are filled in by the database (trigger and default).
    const row = { task_id: taskId, body: body.trim() } as TablesInsert<'task_comments'>
    const { error } = await supabase.from('task_comments').insert(row)
    if (error) throw dataError(error)
  })
}

export function useEditComment(projectId: string, taskId: string) {
  return useCommentMutation(projectId, taskId, async ({ id, body }: { id: string; body: string }) => {
    const { data, error } = await supabase.from('task_comments').update({ body: body.trim() }).eq('id', id).select('id')
    if (error) throw dataError(error)
    if (!data.length) throw new Error('Only the author can edit a comment.')
  })
}

export function useDeleteComment(projectId: string, taskId: string) {
  return useCommentMutation(projectId, taskId, async (id: string) => {
    const { data, error } = await supabase.from('task_comments').delete().eq('id', id).select('id')
    if (error) throw dataError(error)
    if (!data.length) throw new Error('Only the author or a Workspace Admin can delete a comment.')
  })
}
