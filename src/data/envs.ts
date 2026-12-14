import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { callFunction } from '@/lib/functions'
import type { Database } from '@/lib/database.types'
import { dataError } from '@/data/errors'

export type EnvAccessAction = Database['public']['Enums']['env_access_action']

const envsKey = (projectId: string) => ['envs', projectId] as const
const accessLogKey = (workspaceId: string) => ['env-access-log', workspaceId] as const

export type EnvSummary = {
  id: string
  name: string
  variableCount: number
  updatedAt: string
  updatedBy: string | null
}

/** Env names and variable counts only; contents never leave the database except through reveal-env. */
export function useEnvs(projectId: string) {
  return useQuery({
    queryKey: envsKey(projectId),
    queryFn: async (): Promise<EnvSummary[]> => {
      const { data, error } = await supabase
        .from('envs')
        .select('id, name, variable_count, updated_at, updater:profiles(email, display_name)')
        .eq('project_id', projectId)
        .order('name')
      if (error) throw dataError(error)
      return data.map((env) => ({
        id: env.id,
        name: env.name,
        variableCount: env.variable_count,
        updatedAt: env.updated_at,
        updatedBy: env.updater ? env.updater.display_name.trim() || env.updater.email : null,
      }))
    },
  })
}

/** Reveals or copies an Env with a fresh Authenticator Code; the server logs it either way. */
export async function revealEnv(envId: string, code: string, action: 'reveal' | 'copy'): Promise<string> {
  const { content } = await callFunction<{ content: string }>('reveal-env', { envId, code, action })
  return content
}

export function useSaveEnv(projectId: string, workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { envId?: string; name: string; content: string }) =>
      callFunction<{ envId: string; variableCount: number }>('save-env', {
        projectId,
        envId: input.envId ?? null,
        name: input.name.trim(),
        content: input.content,
      }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: envsKey(projectId) }),
        queryClient.invalidateQueries({ queryKey: accessLogKey(workspaceId) }),
      ]),
  })
}

export function useDeleteEnv(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (envId: string) => {
      const { data, error } = await supabase.from('envs').delete().eq('id', envId).select('id')
      if (error) throw dataError(error)
      if (!data.length) throw new Error('Only Editors can delete an Env.')
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: envsKey(projectId) }),
  })
}

export function useInvalidateAccessLog(workspaceId: string) {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: accessLogKey(workspaceId) })
}

const PAGE_SIZE = 50

export type AccessLogEntry = {
  id: number
  action: EnvAccessAction
  created_at: string
  user_email: string
  env_name: string
  project_name: string
  project_id: string | null
}

/** The Workspace's Env Access Log, newest first, 50 rows a page. Owners and Admins only (RLS). */
export function useEnvAccessLog(workspaceId: string) {
  return useInfiniteQuery({
    queryKey: accessLogKey(workspaceId),
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<AccessLogEntry[]> => {
      const { data, error } = await supabase
        .from('env_access_logs')
        .select('id, action, created_at, user_email, env_name, project_name, project_id')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(pageParam, pageParam + PAGE_SIZE - 1)
      if (error) throw dataError(error)
      return data
    },
    getNextPageParam: (lastPage, pages) => (lastPage.length === PAGE_SIZE ? pages.length * PAGE_SIZE : undefined),
  })
}
