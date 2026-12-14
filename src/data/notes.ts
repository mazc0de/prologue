import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { dataError } from '@/data/errors'

export const noteKeys = {
  list: (projectId: string) => ['notes', projectId] as const,
  one: (noteId: string) => ['note', noteId] as const,
}

type Person = { email: string; display_name: string }

export type NoteSummary = { id: string; title: string; updated_at: string }
export type Note = NoteSummary & { project_id: string; body: string; created_at: string; editor: Person | null }

/** A Project's Notes, most recently saved first. Bodies are loaded per Note. */
export function useNotes(projectId: string) {
  return useQuery({
    queryKey: noteKeys.list(projectId),
    queryFn: async (): Promise<NoteSummary[]> => {
      const { data, error } = await supabase
        .from('notes')
        .select('id, title, updated_at')
        .eq('project_id', projectId)
        .order('updated_at', { ascending: false })
      if (error) throw dataError(error)
      return data
    },
  })
}

export function useNote(noteId: string) {
  return useQuery({
    queryKey: noteKeys.one(noteId),
    queryFn: async (): Promise<Note | null> => {
      const { data, error } = await supabase
        .from('notes')
        .select('id, project_id, title, body, created_at, updated_at, editor:profiles!notes_updated_by_fkey(email, display_name)')
        .eq('id', noteId)
        .maybeSingle()
      if (error) throw dataError(error)
      return data
    },
  })
}

export function useCreateNote(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (title: string) => {
      const { data, error } = await supabase
        .from('notes')
        .insert({ project_id: projectId, title: title.trim() })
        .select('id')
        .single()
      if (error) throw dataError(error)
      return data.id
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: noteKeys.list(projectId) }),
  })
}

/**
 * Saves a Note only if nobody saved it since it was opened (`updated_at` still matches),
 * so two Editors never silently overwrite each other.
 */
export function useSaveNote(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ note, title, body }: { note: Note; title: string; body: string }) => {
      const { data, error } = await supabase
        .from('notes')
        .update({ title: title.trim(), body })
        .eq('id', note.id)
        .eq('updated_at', note.updated_at)
        .select('id')
      if (error) throw dataError(error)
      if (!data.length) {
        throw new Error('Someone else saved this Note after you opened it. Copy your changes, then reload the Note.')
      }
    },
    onSettled: (_data, _error, { note }) => {
      queryClient.invalidateQueries({ queryKey: noteKeys.list(projectId) })
      queryClient.invalidateQueries({ queryKey: noteKeys.one(note.id) })
    },
  })
}

export function useDeleteNote(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (noteId: string) => {
      const { error } = await supabase.from('notes').delete().eq('id', noteId)
      if (error) throw dataError(error)
    },
    onSuccess: (_data, noteId) => {
      queryClient.removeQueries({ queryKey: noteKeys.one(noteId) })
      return queryClient.invalidateQueries({ queryKey: noteKeys.list(projectId) })
    },
  })
}
