import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { MoreHorizontalIcon, RotateCcwKeyIcon, UserMinusIcon } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { PageHeader, SectionHeading } from '@/components/page-header'
import { PersonAvatar } from '@/components/person-avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormError } from '@/auth/auth-layout'
import { useCurrentUserId } from '@/data/profile'
import {
  isAdminRole,
  ROLE_NAMES,
  useChangeMemberRole,
  useInvite,
  useRemoveMember,
  useResetAuthenticator,
  useRevokeInvitation,
  useWorkspace,
  useWorkspaceInvitations,
  useWorkspaceMembers,
  type WorkspaceMember,
} from '@/data/workspaces'

const dateFormat = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' })

export function WorkspaceMembersRoute() {
  const { workspaceId = '' } = useParams()
  const workspace = useWorkspace(workspaceId).data
  const members = useWorkspaceMembers(workspaceId)
  const canManage = isAdminRole(workspace?.role)
  const invitations = useWorkspaceInvitations(workspaceId, canManage)

  if (!workspace) return null

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Members"
        description={
          canManage
            ? 'Owners and Admins invite people and act as Editors on every Project. Members see only the Projects they’re added to.'
            : 'People in this Workspace.'
        }
      />

      {canManage ? (
        <>
          <SectionHeading>Invite</SectionHeading>
          <InviteForm workspaceId={workspaceId} members={members.data ?? []} />
        </>
      ) : null}

      <SectionHeading count={members.data?.length}>Members</SectionHeading>
      {members.isError ? <FormError error={members.error} /> : null}
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {(members.data ?? []).map((member) => (
          <MemberRow key={member.userId} workspaceId={workspaceId} member={member} canManage={canManage} />
        ))}
      </ul>

      {canManage && invitations.data?.length ? (
        <>
          <SectionHeading count={invitations.data.length}>Pending Invitations</SectionHeading>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {invitations.data.map((invitation) => (
              <InvitationRow key={invitation.id} workspaceId={workspaceId} invitation={invitation} />
            ))}
          </ul>
        </>
      ) : null}
    </div>
  )
}

function InviteForm({ workspaceId, members }: { workspaceId: string; members: WorkspaceMember[] }) {
  const invite = useInvite(workspaceId)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'admin' | 'member'>('member')
  const [problem, setProblem] = useState<Error | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    const address = email.trim().toLowerCase()
    if (members.some((member) => member.email === address)) {
      setProblem(new Error(`${address} is already a member of this Workspace.`))
      return
    }
    setProblem(null)
    invite.mutate(
      { email: address, role },
      {
        onSuccess: () => {
          toast.success(`Invited ${address}`, {
            description: 'Prologue doesn’t send an email: let them know to sign up with this address.',
          })
          setEmail('')
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Input
          type="email"
          required
          aria-label="Email address"
          placeholder="name@company.com"
          autoComplete="off"
          spellCheck={false}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-9 min-w-56 flex-1"
        />
        <Select value={role} onValueChange={(value) => setRole(value as 'admin' | 'member')}>
          <SelectTrigger aria-label="Workspace Role" className="h-9 w-32 bg-card data-[size=default]:h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="member">Member</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
          </SelectContent>
        </Select>
        <Button type="submit" className="h-9" disabled={invite.isPending || !email.trim()}>
          {invite.isPending ? 'Inviting…' : 'Invite'}
        </Button>
      </div>
      <FormError error={problem ?? invite.error} />
      <p className="text-small text-muted-foreground">
        The Invitation appears for them once they sign up (or sign in) with this email. Prologue doesn’t send an email, so
        tell them yourself.
      </p>
    </form>
  )
}

function MemberRow({ workspaceId, member, canManage }: { workspaceId: string; member: WorkspaceMember; canManage: boolean }) {
  const currentUserId = useCurrentUserId()
  const changeRole = useChangeMemberRole(workspaceId)
  const removeMember = useRemoveMember(workspaceId)
  const resetAuthenticator = useResetAuthenticator(workspaceId)
  const [confirm, setConfirm] = useState<'remove' | 'reset' | null>(null)

  const isSelf = member.userId === currentUserId
  const isOwner = member.role === 'owner'
  const name = member.displayName.trim() || member.email
  const editable = canManage && !isOwner
  const showMenu = canManage && !isOwner && !isSelf

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <PersonAvatar name={name} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">
          {name}
          {isSelf ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
        </div>
        <div className="truncate text-small text-muted-foreground">
          {member.displayName.trim() ? `${member.email} · ` : ''}joined {dateFormat.format(new Date(member.joinedAt))}
        </div>
      </div>

      {editable ? (
        <Select
          value={member.role}
          disabled={changeRole.isPending}
          onValueChange={(role) =>
            changeRole.mutate(
              { memberId: member.userId, role: role as 'admin' | 'member' },
              {
                onSuccess: () => toast.success(`${name} is now ${role === 'admin' ? 'an Admin' : 'a Member'}`),
                onError: (error) => toast.error(error.message),
              },
            )
          }
        >
          <SelectTrigger aria-label={`Workspace Role of ${name}`} size="sm" className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="member">Member</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
          </SelectContent>
        </Select>
      ) : (
        <Badge variant={isOwner ? 'default' : 'secondary'}>{ROLE_NAMES[member.role]}</Badge>
      )}

      {showMenu ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${name}`}>
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onSelect={() => setConfirm('reset')}>
              <RotateCcwKeyIcon />
              Reset authenticator
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirm('remove')}>
              <UserMinusIcon />
              Remove from Workspace
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span className="w-7" aria-hidden="true" />
      )}

      <ConfirmDialog
        open={confirm === 'reset'}
        onOpenChange={(open) => setConfirm(open ? 'reset' : null)}
        title={`Reset ${name}’s authenticator?`}
        description="They’re signed out everywhere, and link a new authenticator app the next time they sign in. Only do this when you’ve confirmed with them that they lost their phone."
        confirmLabel="Reset authenticator"
        pendingLabel="Resetting…"
        onConfirm={async () => {
          await resetAuthenticator.mutateAsync(member.userId)
          toast.success(`Reset ${name}’s authenticator`)
        }}
      />
      <ConfirmDialog
        open={confirm === 'remove'}
        onOpenChange={(open) => setConfirm(open ? 'remove' : null)}
        title={`Remove ${name}?`}
        description="They lose access to this Workspace and every Project in it. You can invite them again later."
        confirmLabel="Remove"
        pendingLabel="Removing…"
        destructive
        onConfirm={async () => {
          await removeMember.mutateAsync(member.userId)
          toast.success(`Removed ${name}`)
        }}
      />
    </li>
  )
}

function InvitationRow({
  workspaceId,
  invitation,
}: {
  workspaceId: string
  invitation: { id: string; email: string; role: 'owner' | 'admin' | 'member'; created_at: string }
}) {
  const revoke = useRevokeInvitation(workspaceId)
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{invitation.email}</div>
        <div className="text-small text-muted-foreground">
          {ROLE_NAMES[invitation.role]} · invited {dateFormat.format(new Date(invitation.created_at))}
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={revoke.isPending}
        onClick={() =>
          revoke.mutate(invitation.id, {
            onSuccess: () => toast(`Revoked the Invitation for ${invitation.email}`),
            onError: (error) => toast.error(error.message),
          })
        }
      >
        Revoke
      </Button>
    </li>
  )
}
