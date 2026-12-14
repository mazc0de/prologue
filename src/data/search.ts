import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { dataError } from '@/data/errors'

export type SearchKind = 'project' | 'task' | 'note' | 'release' | 'credential' | 'env' | 'branch' | 'quick_link'

export type SearchResult = {
  kind: SearchKind
  id: string
  project_id: string
  project_name: string
  title: string
  detail: string
  url: string | null
}

export const MIN_SEARCH_LENGTH = 2

/** Searches everything the caller can see in a Workspace. RLS decides what that is. */
export function useWorkspaceSearch(workspaceId: string, query: string) {
  const trimmed = query.trim()
  return useQuery({
    queryKey: ['search', workspaceId, trimmed.toLowerCase()],
    enabled: trimmed.length >= MIN_SEARCH_LENGTH,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    queryFn: async (): Promise<SearchResult[]> => {
      const { data, error } = await supabase.rpc('search_workspace', { p_workspace_id: workspaceId, p_query: trimmed })
      if (error) throw dataError(error)
      return data as SearchResult[]
    },
  })
}
