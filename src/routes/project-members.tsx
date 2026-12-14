import { useState } from 'react'
import { MoreHorizontalIcon, UserMinusIcon } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { SectionHeading } from '@/components/page-header'
import { PersonAvatar } from '@/components/person-avatar'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormError } from '@/auth/auth-layout'
import {
  PROJECT_ROLE_NAMES,
  useAddProjectMember,
  useChangeProjectRole,
  useProjectMembers,
  useRemoveProjectMember,
  type ProjectMember,
  type ProjectRole,
} from '@/data/projects'
import { isAdminRole, ROLE_NAMES, useWorkspaceMembers } from '@/data/workspaces'
import { useProjectContext } from '@/project/project-context'

export function ProjectMembersRoute() {
  const { project, isWorkspaceAdmin } = useProjectContext()
  const members = useProjectMembers(project.id)
  const workspaceMembers = useWorkspaceMembers(project.workspace_id)
  const list = members.data ?? []
  const admins = (workspaceMembers.data ?? []).filter((member) => isAdminRole(member.role))

  return (
    <div className="max-w-3xl">
      <p className="mb-6 text-pretty text-muted-foreground">
        Editors change everything on this Project and reveal its Envs. Viewers read it, without Env contents or secret
        Credential fields.
      </p>

      {isWorkspaceAdmin ? <AddMember projectMemberIds={new Set(list.map((m) => m.userId))} /> : null}

      <SectionHeading count={list.length}>Project Members</SectionHeading>
      {members.isError ? <FormError error={members.error} /> : null}
      {list.length ? (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {list.map((member) => (
            <MemberRow key={member.userId} member={member} canManage={isWorkspaceAdmin} />
          ))}
        </ul>
      ) : members.isSuccess ? (
        <p className="text-muted-foreground">Nobody has been added yet.</p>
      ) : null}

      {admins.length ? (
        <>
          <SectionHeading count={admins.length}>Workspace Owner and Admins</SectionHeading>
          <p className="mb-3 text-small text-muted-foreground">They act as Editors on every Project in the Workspace.</p>
          <ul className="flex flex-wrap gap-2">
            {admins.map((admin) => {
              const name = admin.displayName.trim() || admin.email
              return (
                <li key={admin.userId} className="flex items-center gap-2 rounded-full border border-border bg-card py-1 pr-3 pl-1">
                  <PersonAvatar name={name} className="size-6 text-[10px]" />
                  <span className="text-small">
                    {name} <span className="text-muted-foreground">· {ROLE_NAMES[admin.role]}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      ) : null}
    </div>
  )
}

function AddMember({ projectMemberIds }: { projectMemberIds: Set<string> }) {
  const { project } = useProjectContext()
  const workspaceMembers = useWorkspaceMembers(project.workspace_id)
  const add = useAddProjectMember(project.id, project.workspace_id)
  const [userId, setUserId] = useState('')
  const [role, setRole] = useState<ProjectRole>('editor')

  // Owners and Admins already see every Project; only Members need adding.
  const candidates = (workspaceMembers.data ?? []).filter(
    (member) => member.role === 'member' && !projectMemberIds.has(member.userId),
  )

  return (
    <>
      <SectionHeading>Add a Workspace member</SectionHeading>
      {candidates.length ? (
        <div className="flex flex-wrap gap-2">
          <Select value={userId} onValueChange={setUserId}>
            <SelectTrigger aria-label="Workspace member" className="h-9 w-64 bg-card data-[size=default]:h-9">
              <SelectValue placeholder="Choose a member" />
            </SelectTrigger>
            <SelectContent>
              {candidates.map((member) => (
                <SelectItem key={member.userId} value={member.userId}>
                  {member.displayName.trim() || member.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <RoleSelect value={role} onChange={setRole} className="h-9 w-28 bg-card data-[size=default]:h-9" />
          <Button
            className="h-9"
            disabled={!userId || add.isPending}
            onClick={() =>
              add.mutate(
                { userId, role },
                {
                  onSuccess: () => {
                    toast.success('Added to the Project')
                    setUserId('')
                  },
                  onError: (error) => toast.error(error.message),
                },
              )
            }
          >
            {add.isPending ? 'Adding…' : 'Add'}
          </Button>
        </div>
      ) : (
        <p className="text-small text-muted-foreground">
          Every Workspace Member is already on this Project. Invite more people from the Workspace’s Members page.
        </p>
      )}
    </>
  )
}

function RoleSelect({
  value,
  onChange,
  className,
  label = 'Project Role',
  disabled,
}: {
  value: ProjectRole
  onChange: (role: ProjectRole) => void
  className?: string
  label?: string
  disabled?: boolean
}) {
  return (
    <Select value={value} disabled={disabled} onValueChange={(next) => onChange(next as ProjectRole)}>
      <SelectTrigger aria-label={label} size="sm" className={className ?? 'w-28'}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="editor">Editor</SelectItem>
        <SelectItem value="viewer">Viewer</SelectItem>
      </SelectContent>
    </Select>
  )
}

function MemberRow({ member, canManage }: { member: ProjectMember; canManage: boolean }) {
  const { project } = useProjectContext()
  const changeRole = useChangeProjectRole(project.id, project.workspace_id)
  const remove = useRemoveProjectMember(project.id, project.workspace_id)
  const [confirming, setConfirming] = useState(false)
  const name = member.displayName.trim() || member.email

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <PersonAvatar name={name} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{name}</div>
        {member.displayName.trim() ? <div className="truncate text-small text-muted-foreground">{member.email}</div> : null}
      </div>
      {canManage ? (
        <>
          <RoleSelect
            label={`Project Role of ${name}`}
            value={member.role}
            disabled={changeRole.isPending}
            onChange={(role) =>
              changeRole.mutate(
                { userId: member.userId, role },
                {
                  onSuccess: () => toast.success(`${name} is now ${role === 'editor' ? 'an Editor' : 'a Viewer'}`),
                  onError: (error) => toast.error(error.message),
                },
              )
            }
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${name}`}>
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
                <UserMinusIcon />
                Remove from Project
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title={`Remove ${name} from ${project.name}?`}
            description="They stay in the Workspace but can no longer open this Project. Tasks assigned to them lose their Assignee."
            confirmLabel="Remove"
            destructive
            onConfirm={async () => {
              await remove.mutateAsync(member.userId)
              toast(`Removed ${name} from the Project`)
            }}
          />
        </>
      ) : (
        <span className="text-small text-muted-foreground">{PROJECT_ROLE_NAMES[member.role]}</span>
      )}
    </li>
  )
}
