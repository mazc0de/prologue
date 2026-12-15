import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Database, TablesInsert } from '@/lib/database.types'
import { openTaskCount, trayCells } from '@/lib/tray'
import type { TrayCell } from '@/components/task-tray/task-tray'
import { dataError } from '@/data/errors'

export type ProjectStatus = Database['public']['Enums']['project_status']
export type ProjectRole = Database['public']['Enums']['project_role']

export const PROJECT_ROLE_NAMES: Record<ProjectRole, string> = { editor: 'Editor', viewer: 'Viewer' }

export const projectKeys = {
  list: (workspaceId: string) => ['projects', workspaceId] as const,
  detail: (projectId: string) => ['project', projectId] as const,
  role: (projectId: string) => ['project-role', projectId] as const,
  members: (projectId: string) => ['project-members', projectId] as const,
  branches: (projectId: string) => ['branches', projectId] as const,
  quickLinks: (projectId: string) => ['quick-links', projectId] as const,
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export type ProjectSummary = {
  id: string
  name: string
  description: string
  repositoryUrl: string | null
  /** Chosen icon name, or null for the automatic one (src/components/project-icons.ts). */
  icon: string | null
  status: ProjectStatus
  cells: TrayCell[]
  openTasks: number
  members: { userId: string; name: string }[]
}

/** Every Project in the Workspace the user can see, with its Task tray and Project Members. */
export function useWorkspaceProjects(workspaceId: string) {
  return useQuery({
    queryKey: projectKeys.list(workspaceId),
    queryFn: async (): Promise<ProjectSummary[]> => {
      const { data, error } = await supabase
        .from('projects')
        .select(
          'id, name, description, repository_url, icon, status, board_columns(id, position, is_done), tasks(id, title, column_id), project_members(user_id, member:workspace_members!inner(profile:profiles!inner(email, display_name)))',
        )
        .eq('workspace_id', workspaceId)
        .order('name')
      if (error) throw dataError(error)
      return data.map((project) => {
        const cells = trayCells(project.board_columns, project.tasks)
        return {
          id: project.id,
          name: project.name,
          description: project.description,
          repositoryUrl: project.repository_url,
          icon: project.icon,
          status: project.status,
          cells,
          openTasks: openTaskCount(cells),
          members: project.project_members.map((member) => ({
            userId: member.user_id,
            name: member.member.profile.display_name.trim() || member.member.profile.email,
          })),
        }
      })
    },
  })
}

export function useProject(projectId: string) {
  return useQuery({
    queryKey: projectKeys.detail(projectId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('projects')
        .select('id, workspace_id, name, description, repository_url, icon, status, created_at')
        .eq('id', projectId)
        .maybeSingle()
      if (error) throw dataError(error)
      return data
    },
  })
}

/** The user's effective Project Role: Workspace Owners and Admins count as Editors. */
export function useProjectRole(projectId: string) {
  return useQuery({
    queryKey: projectKeys.role(projectId),
    queryFn: async (): Promise<ProjectRole | null> => {
      const { data, error } = await supabase.rpc('my_project_role', { p_project_id: projectId })
      if (error) throw dataError(error)
      return data ?? null
    },
  })
}

export function useCreateProject(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { name: string; description: string; repositoryUrl: string; icon: string | null }) => {
      const { data, error } = await supabase.rpc('create_project', {
        p_workspace_id: workspaceId,
        p_name: input.name,
        p_description: input.description,
        p_repository_url: input.repositoryUrl,
        p_icon: input.icon ?? undefined,
      })
      if (error) throw dataError(error, { '23514': 'Check the fields: the Repository URL must start with http:// or https://.' })
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.list(workspaceId) }),
  })
}

export function useUpdateProject(projectId: string, workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      changes: Partial<{
        name: string
        description: string
        repository_url: string | null
        icon: string | null
        status: ProjectStatus
      }>,
    ) => {
      const { data, error } = await supabase.from('projects').update(changes).eq('id', projectId).select('id')
      if (error) throw dataError(error, { '23514': 'Check the fields: the Repository URL must start with http:// or https://.' })
      if (!data.length) throw new Error('Only Editors can change this Project.')
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: projectKeys.detail(projectId) }),
        queryClient.invalidateQueries({ queryKey: projectKeys.list(workspaceId) }),
      ]),
  })
}

export function useDeleteProject(projectId: string, workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (confirmName: string) => {
      const { error } = await supabase.rpc('delete_project', { p_project_id: projectId, p_confirm_name: confirmName })
      if (error) throw dataError(error, { '22023': 'Type the Project name exactly to delete it.' })
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: projectKeys.detail(projectId) })
      return queryClient.invalidateQueries({ queryKey: projectKeys.list(workspaceId) })
    },
  })
}

// ---------------------------------------------------------------------------
// Project Members
// ---------------------------------------------------------------------------

export type ProjectMember = { userId: string; role: ProjectRole; email: string; displayName: string }

export function useProjectMembers(projectId: string) {
  return useQuery({
    queryKey: projectKeys.members(projectId),
    queryFn: async (): Promise<ProjectMember[]> => {
      const { data, error } = await supabase
        .from('project_members')
        .select('user_id, role, member:workspace_members!inner(profile:profiles!inner(email, display_name))')
        .eq('project_id', projectId)
      if (error) throw dataError(error)
      return data
        .map((row) => ({
          userId: row.user_id,
          role: row.role,
          email: row.member.profile.email,
          displayName: row.member.profile.display_name,
        }))
        .sort((a, b) => (a.displayName || a.email).localeCompare(b.displayName || b.email))
    },
  })
}

function useInvalidateProjectMembers(projectId: string, workspaceId: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: projectKeys.members(projectId) }),
      queryClient.invalidateQueries({ queryKey: projectKeys.list(workspaceId) }),
    ])
}

export function useAddProjectMember(projectId: string, workspaceId: string) {
  const invalidate = useInvalidateProjectMembers(projectId, workspaceId)
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: ProjectRole }) => {
      // workspace_id is filled in by a trigger; clients may not set it (column grants).
      const row = { project_id: projectId, user_id: userId, role } as TablesInsert<'project_members'>
      const { error } = await supabase.from('project_members').insert(row)
      if (error) throw dataError(error, { '23505': 'Already a Project Member.' })
    },
    onSuccess: invalidate,
  })
}

export function useChangeProjectRole(projectId: string, workspaceId: string) {
  const invalidate = useInvalidateProjectMembers(projectId, workspaceId)
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: ProjectRole }) => {
      const { data, error } = await supabase
        .from('project_members')
        .update({ role })
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .select('user_id')
      if (error) throw dataError(error)
      if (!data.length) throw new Error('Only Workspace Owners and Admins can change Project Roles.')
    },
    onSuccess: invalidate,
  })
}

export function useRemoveProjectMember(projectId: string, workspaceId: string) {
  const invalidate = useInvalidateProjectMembers(projectId, workspaceId)
  return useMutation({
    mutationFn: async (userId: string) => {
      const { data, error } = await supabase
        .from('project_members')
        .delete()
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .select('user_id')
      if (error) throw dataError(error)
      if (!data.length) throw new Error('Only Workspace Owners and Admins can remove Project Members.')
    },
    onSuccess: invalidate,
  })
}

// ---------------------------------------------------------------------------
// Branches and Quick Links
// ---------------------------------------------------------------------------

export type Branch = { id: string; name: string; description: string; position: number }
export type QuickLink = { id: string; name: string; description: string; url: string; position: number }

export function useBranches(projectId: string) {
  return useQuery({
    queryKey: projectKeys.branches(projectId),
    queryFn: async (): Promise<Branch[]> => {
      const { data, error } = await supabase
        .from('branches')
        .select('id, name, description, position')
        .eq('project_id', projectId)
        .order('position')
        .order('created_at')
      if (error) throw dataError(error)
      return data
    },
  })
}

export function useSaveBranch(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (branch: { id?: string; name: string; description: string; position?: number }) => {
      const fields = { name: branch.name.trim(), description: branch.description.trim() }
      const { error } = branch.id
        ? await supabase.from('branches').update(fields).eq('id', branch.id)
        : await supabase.from('branches').insert({ ...fields, project_id: projectId, position: branch.position ?? Date.now() })
      if (error) throw dataError(error, { '23505': `A Branch named “${fields.name}” is already listed.` })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.branches(projectId) }),
  })
}

export function useDeleteBranch(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('branches').delete().eq('id', id)
      if (error) throw dataError(error)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.branches(projectId) }),
  })
}

export function useQuickLinks(projectId: string) {
  return useQuery({
    queryKey: projectKeys.quickLinks(projectId),
    queryFn: async (): Promise<QuickLink[]> => {
      const { data, error } = await supabase
        .from('quick_links')
        .select('id, name, description, url, position')
        .eq('project_id', projectId)
        .order('position')
        .order('created_at')
      if (error) throw dataError(error)
      return data
    },
  })
}

export function useSaveQuickLink(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (link: { id?: string; name: string; description: string; url: string }) => {
      const fields = { name: link.name.trim(), description: link.description.trim(), url: link.url.trim() }
      const { error } = link.id
        ? await supabase.from('quick_links').update(fields).eq('id', link.id)
        : await supabase.from('quick_links').insert({ ...fields, project_id: projectId, position: Date.now() })
      if (error) throw dataError(error, { '23514': 'The URL must start with http:// or https://.' })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.quickLinks(projectId) }),
  })
}

export function useDeleteQuickLink(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('quick_links').delete().eq('id', id)
      if (error) throw dataError(error)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.quickLinks(projectId) }),
  })
}
