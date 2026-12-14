import { Navigate } from 'react-router'
import { AuthLayout } from '@/auth/auth-layout'
import { useProfile } from '@/data/profile'
import { useMyInvitations, useMyWorkspaces } from '@/data/workspaces'
import { CreateWorkspaceForm } from '@/workspace/create-workspace-form'
import { InvitationList } from '@/workspace/invitation-list'

/** `/`: opens the last-used Workspace, or onboarding for someone without one (HANDOFF "Navigation"). */
export function StartRoute() {
  const profile = useProfile()
  const workspaces = useMyWorkspaces()
  const invitations = useMyInvitations()

  if (profile.isPending || workspaces.isPending || invitations.isPending) {
    return <div className="min-h-dvh bg-background" aria-busy="true" />
  }

  const list = workspaces.data ?? []
  if (list.length) {
    const target = list.find((w) => w.id === profile.data?.last_workspace_id) ?? list[0]
    return <Navigate to={`/w/${target.id}`} replace />
  }

  if (invitations.data?.length) {
    return (
      <AuthLayout
        wide
        title="You’ve been invited"
        description="Accept an Invitation to join that Workspace, or create your own below."
      >
        <InvitationList />
        <h2 className="mt-10 mb-4 text-section text-muted-foreground">Or create your own Workspace</h2>
        <CreateWorkspaceForm />
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Create your first Workspace"
      description="A Workspace holds your Projects and the people who work on them."
    >
      <CreateWorkspaceForm />
    </AuthLayout>
  )
}
