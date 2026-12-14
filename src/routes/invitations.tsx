import { Link } from 'react-router'
import { AuthLayout } from '@/auth/auth-layout'
import { useMyInvitations } from '@/data/workspaces'
import { InvitationList } from '@/workspace/invitation-list'

export function InvitationsRoute() {
  const invitations = useMyInvitations()
  const none = invitations.isSuccess && invitations.data.length === 0
  return (
    <AuthLayout
      wide
      title="Invitations"
      description={none ? 'No pending Invitations.' : 'Accept to join a Workspace. Its Owner or Admins add you to Projects.'}
      footer={
        <Link to="/" className="font-medium text-primary underline-offset-4 hover:underline">
          Back to Prologue
        </Link>
      }
    >
      <InvitationList />
    </AuthLayout>
  )
}
