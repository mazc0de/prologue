import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ROLE_NAMES, useMyInvitations, useRespondToInvitation } from '@/data/workspaces'

/** The user's pending Invitations, each with Accept and Decline. */
export function InvitationList() {
  const navigate = useNavigate()
  const invitations = useMyInvitations()
  const respond = useRespondToInvitation()

  if (!invitations.data?.length) return null

  return (
    <ul className="flex flex-col gap-2">
      {invitations.data.map((invitation) => {
        const busy = respond.isPending && respond.variables?.invitationId === invitation.id
        return (
          <li key={invitation.id} className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{invitation.workspace_name}</div>
              <div className="truncate text-small text-muted-foreground">
                {ROLE_NAMES[invitation.role]}
                {invitation.invited_by_name ? ` · invited by ${invitation.invited_by_name}` : ''}
              </div>
            </div>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                respond.mutate(
                  { invitationId: invitation.id, accept: false },
                  {
                    onSuccess: () => toast(`Declined the Invitation to ${invitation.workspace_name}`),
                    onError: (error) => toast.error(error.message),
                  },
                )
              }
            >
              Decline
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                respond.mutate(
                  { invitationId: invitation.id, accept: true },
                  {
                    onSuccess: () => navigate(`/w/${invitation.workspace_id}`),
                    onError: (error) => toast.error(error.message),
                  },
                )
              }
            >
              Accept
            </Button>
          </li>
        )
      })}
    </ul>
  )
}
