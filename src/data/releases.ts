import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { dataError } from '@/data/errors'

const releasesKey = (projectId: string) => ['releases', projectId] as const

export type Release = {
  id: string
  version: string
  target: string
  released_on: string
  notes: string
  created_at: string
  author: { email: string; display_name: string } | null
}

/** A Project's Release log, newest first. */
export function useReleases(projectId: string) {
  return useQuery({
    queryKey: releasesKey(projectId),
    queryFn: async (): Promise<Release[]> => {
      const { data, error } = await supabase
        .from('releases')
        .select('id, version, target, released_on, notes, created_at, author:profiles(email, display_name)')
        .eq('project_id', projectId)
        .order('released_on', { ascending: false })
        .order('created_at', { ascending: false })
      if (error) throw dataError(error)
      return data
    },
  })
}

export type ReleaseDraft = { id?: string; version: string; target: string; released_on: string; notes: string }

export function useSaveRelease(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...draft }: ReleaseDraft) => {
      const values = { ...draft, version: draft.version.trim(), target: draft.target.trim() }
      const { error } = id
        ? await supabase.from('releases').update(values).eq('id', id)
        : await supabase.from('releases').insert({ ...values, project_id: projectId })
      if (error) throw dataError(error)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: releasesKey(projectId) }),
  })
}

export function useDeleteRelease(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (releaseId: string) => {
      const { error } = await supabase.from('releases').delete().eq('id', releaseId)
      if (error) throw dataError(error)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: releasesKey(projectId) }),
  })
}
