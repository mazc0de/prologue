import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { callFunction } from '@/lib/functions'
import type { Database } from '@/lib/database.types'
import { dataError } from '@/data/errors'
import { profileKey, useCurrentUserId } from '@/data/profile'

export type WorkspaceRole = Database['public']['Enums']['workspace_role']

export const ROLE_NAMES: Record<WorkspaceRole, string> = { owner: 'Owner', admin: 'Admin', member: 'Member' }

export const isAdminRole = (role: WorkspaceRole | undefined) => role === 'owner' || role === 'admin'

const keys = {
  mine: (userId: string) => ['workspaces', userId] as const,
  members: (workspaceId: string) => ['workspace-members', workspaceId] as const,
  invitations: (workspaceId: string) => ['workspace-invitations', workspaceId] as const,
  myInvitations: (userId: string) => ['my-invitations', userId] as const,
}

// ---------------------------------------------------------------------------
// Workspaces
// ---------------------------------------------------------------------------

export type MyWorkspace = { id: string; name: string; role: WorkspaceRole }

/** Every Workspace the user belongs to, with their Workspace Role, by name. */
export function useMyWorkspaces() {
  const userId = useCurrentUserId()
  return useQuery({
    queryKey: keys.mine(userId),
    queryFn: async (): Promise<MyWorkspace[]> => {
      const { data, error } = await supabase
        .from('workspace_members')
        .select('role, workspace:workspaces!inner(id, name)')
        .eq('user_id', userId)
      if (error) throw dataError(error)
      return data
        .map((row) => ({ id: row.workspace.id, name: row.workspace.name, role: row.role }))
        .sort((a, b) => a.name.localeCompare(b.name))
    },
  })
}

/** The given Workspace with the user's role in it, from the cached list. */
export function useWorkspace(workspaceId: string) {
  const workspaces = useMyWorkspaces()
  return { ...workspaces, data: workspaces.data?.find((w) => w.id === workspaceId) }
}

export function useCreateWorkspace() {
  const userId = useCurrentUserId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (name: string) => {
      const { data, error } = await supabase.rpc('create_workspace', { p_name: name })
      if (error) throw dataError(error)
      return data
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.mine(userId) }),
        queryClient.invalidateQueries({ queryKey: profileKey(userId) }),
      ]),
  })
}

export function useRenameWorkspace(workspaceId: string) {
  const userId = useCurrentUserId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (name: string) => {
      const { error } = await supabase.from('workspaces').update({ name }).eq('id', workspaceId)
      if (error) throw dataError(error)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.mine(userId) }),
  })
}

export function useDeleteWorkspace(workspaceId: string) {
  const userId = useCurrentUserId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.from('workspaces').delete().eq('id', workspaceId).select('id')
      if (error) throw dataError(error)
      if (!data.length) throw new Error('Only the Workspace Owner can delete it.')
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.mine(userId) }),
        queryClient.invalidateQueries({ queryKey: profileKey(userId) }),
      ]),
  })
}

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

export type WorkspaceMember = {
  userId: string
  role: WorkspaceRole
  email: string
  displayName: string
  joinedAt: string
}

const ROLE_ORDER: Record<WorkspaceRole, number> = { owner: 0, admin: 1, member: 2 }

export function useWorkspaceMembers(workspaceId: string) {
  return useQuery({
    queryKey: keys.members(workspaceId),
    queryFn: async (): Promise<WorkspaceMember[]> => {
      const { data, error } = await supabase
        .from('workspace_members')
        .select('user_id, role, created_at, profile:profiles!inner(email, display_name)')
        .eq('workspace_id', workspaceId)
      if (error) throw dataError(error)
      return data
        .map((row) => ({
          userId: row.user_id,
          role: row.role,
          email: row.profile.email,
          displayName: row.profile.display_name,
          joinedAt: row.created_at,
        }))
        .sort(
          (a, b) =>
            ROLE_ORDER[a.role] - ROLE_ORDER[b.role] ||
            (a.displayName || a.email).localeCompare(b.displayName || b.email),
        )
    },
  })
}

export function useChangeMemberRole(workspaceId: string) {
  const userId = useCurrentUserId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: 'admin' | 'member' }) => {
      const { data, error } = await supabase
        .from('workspace_members')
        .update({ role })
        .eq('workspace_id', workspaceId)
        .eq('user_id', memberId)
        .select('user_id')
      if (error) throw dataError(error)
      if (!data.length) throw new Error('You don’t have permission to change this role.')
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.members(workspaceId) }),
        queryClient.invalidateQueries({ queryKey: keys.mine(userId) }),
      ]),
  })
}

/** Removes a member, or the user themselves (leaving). The Owner cannot be removed. */
export function useRemoveMember(workspaceId: string) {
  const userId = useCurrentUserId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { data, error } = await supabase
        .from('workspace_members')
        .delete()
        .eq('workspace_id', workspaceId)
        .eq('user_id', memberId)
        .select('user_id')
      if (error) throw dataError(error)
      if (!data.length) throw new Error('You don’t have permission to remove this person.')
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.members(workspaceId) }),
        queryClient.invalidateQueries({ queryKey: keys.mine(userId) }),
      ]),
  })
}

export function useTransferOwnership(workspaceId: string) {
  const userId = useCurrentUserId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (newOwnerId: string) => {
      const { error } = await supabase.rpc('transfer_workspace_ownership', {
        p_workspace_id: workspaceId,
        p_new_owner_id: newOwnerId,
      })
      if (error) throw dataError(error)
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.members(workspaceId) }),
        queryClient.invalidateQueries({ queryKey: keys.mine(userId) }),
      ]),
  })
}

/** A member re-links an authenticator at their next sign-in; all their sessions end now. */
export function useResetAuthenticator(workspaceId: string) {
  return useMutation({
    mutationFn: (memberId: string) => callFunction('reset-authenticator', { workspaceId, userId: memberId }),
  })
}

// ---------------------------------------------------------------------------
// Invitations
// ---------------------------------------------------------------------------

export function useWorkspaceInvitations(workspaceId: string, enabled: boolean) {
  return useQuery({
    queryKey: keys.invitations(workspaceId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('invitations')
        .select('id, email, role, created_at')
        .eq('workspace_id', workspaceId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
      if (error) throw dataError(error)
      return data
    },
    enabled,
  })
}

export function useInvite(workspaceId: string) {
  const userId = useCurrentUserId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ email, role }: { email: string; role: 'admin' | 'member' }) => {
      const { error } = await supabase
        .from('invitations')
        .insert({ workspace_id: workspaceId, email: email.trim().toLowerCase(), role, invited_by: userId })
      if (error) {
        throw dataError(error, {
          '23505': 'This email already has a pending Invitation.',
          '23514': 'Enter a valid email address.',
        })
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.invitations(workspaceId) }),
  })
}

export function useRevokeInvitation(workspaceId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (invitationId: string) => {
      const { error } = await supabase.from('invitations').update({ status: 'revoked' }).eq('id', invitationId)
      if (error) throw dataError(error)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.invitations(workspaceId) }),
  })
}

/** Pending Invitations addressed to the user's confirmed email. */
export function useMyInvitations() {
  const userId = useCurrentUserId()
  return useQuery({
    queryKey: keys.myInvitations(userId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_invitations')
      if (error) throw dataError(error)
      return data
    },
  })
}

export function useRespondToInvitation() {
  const userId = useCurrentUserId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ invitationId, accept }: { invitationId: string; accept: boolean }) => {
      const { error } = await supabase.rpc('respond_to_invitation', { p_invitation_id: invitationId, p_accept: accept })
      if (error) throw dataError(error, { P0002: 'This Invitation is no longer available.' })
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.myInvitations(userId) }),
        queryClient.invalidateQueries({ queryKey: keys.mine(userId) }),
        queryClient.invalidateQueries({ queryKey: profileKey(userId) }),
      ]),
  })
}
