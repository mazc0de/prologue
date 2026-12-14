import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Undo2Icon, UploadIcon } from 'lucide-react'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { PageHeader, SectionHeading } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FormError } from '@/auth/auth-layout'
import { ImportDialog } from '@/import/import-dialog'
import { clearLastImport, loadLastImport } from '@/import/last-import'
import { dataError } from '@/data/errors'
import { projectKeys, useWorkspaceProjects } from '@/data/projects'
import { supabase } from '@/lib/supabase'
import { formatDateTime } from '@/lib/time'
import { useCurrentUserId } from '@/data/profile'
import {
  isAdminRole,
  useDeleteWorkspace,
  useRemoveMember,
  useRenameWorkspace,
  useTransferOwnership,
  useWorkspace,
  useWorkspaceMembers,
  type MyWorkspace,
} from '@/data/workspaces'

export function WorkspaceSettingsRoute() {
  const { workspaceId = '' } = useParams()
  const workspace = useWorkspace(workspaceId).data
  if (!workspace) return null
  const isOwner = workspace.role === 'owner'

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" />
      <SectionHeading>Workspace name</SectionHeading>
      {isAdminRole(workspace.role) ? (
        <RenameForm key={workspace.name} workspace={workspace} />
      ) : (
        <p>{workspace.name}</p>
      )}
      {isAdminRole(workspace.role) ? <ImportSection workspaceId={workspace.id} /> : null}
      {isOwner ? <TransferOwnership workspace={workspace} /> : null}
      <SectionHeading>{isOwner ? 'Delete Workspace' : 'Leave Workspace'}</SectionHeading>
      {isOwner ? <DeleteWorkspace workspace={workspace} /> : <LeaveWorkspace workspace={workspace} />}
    </div>
  )
}

function ImportSection({ workspaceId }: { workspaceId: string }) {
  const [open, setOpen] = useState(false)
  const [lastImport, setLastImport] = useState(() => loadLastImport(workspaceId))
  const [undoing, setUndoing] = useState(false)
  const queryClient = useQueryClient()
  const projects = useWorkspaceProjects(workspaceId)
  // Only Projects that still exist; any renamed since are matched by id.
  const remaining = (lastImport?.projects ?? []).flatMap((imported) => {
    const current = projects.data?.find((project) => project.id === imported.id)
    return current ? [{ id: current.id, name: current.name }] : []
  })

  return (
    <>
      <SectionHeading>Import Projects</SectionHeading>
      <p className="mb-3 text-pretty text-muted-foreground">
        Bring Projects over from a JSON export of the earlier Prologue: Repository, Branches, Quick Links, Releases, Envs,
        Credentials and Tasks. Projects whose name already exists are skipped.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => setOpen(true)}>
          <UploadIcon data-icon="inline-start" />
          Import from a file
        </Button>
        {lastImport && remaining.length ? (
          <Button variant="ghost" className="text-destructive" onClick={() => setUndoing(true)}>
            <Undo2Icon data-icon="inline-start" />
            Undo last import ({remaining.length} {remaining.length === 1 ? 'Project' : 'Projects'})
          </Button>
        ) : null}
      </div>
      <ImportDialog
        workspaceId={workspaceId}
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setLastImport(loadLastImport(workspaceId))
        }}
      />
      <ConfirmDialog
        open={undoing}
        onOpenChange={setUndoing}
        title={`Delete the ${remaining.length} imported ${remaining.length === 1 ? 'Project' : 'Projects'}?`}
        description={
          <>
            Everything in them is deleted for everyone, including changes made since the import on{' '}
            {lastImport ? formatDateTime(lastImport.at) : ''}, with no undo. Other Projects aren’t touched.
          </>
        }
        confirmLabel="Delete imported Projects"
        pendingLabel="Deleting…"
        destructive
        onConfirm={async () => {
          try {
            for (const project of remaining) {
              const { error } = await supabase.rpc('delete_project', { p_project_id: project.id, p_confirm_name: project.name })
              if (error) throw new Error(`${project.name}: ${dataError(error).message}`)
            }
          } finally {
            // Refresh even after a failure, so a retry only covers the Projects still there.
            await queryClient.invalidateQueries({ queryKey: projectKeys.list(workspaceId) })
          }
          clearLastImport(workspaceId)
          setLastImport(null)
          toast(`Deleted ${remaining.length} imported ${remaining.length === 1 ? 'Project' : 'Projects'}`)
        }}
      />
    </>
  )
}

function RenameForm({ workspace }: { workspace: MyWorkspace }) {
  const rename = useRenameWorkspace(workspace.id)
  const [name, setName] = useState(workspace.name)
  const changed = name.trim() !== workspace.name && name.trim() !== ''

  function submit(event: FormEvent) {
    event.preventDefault()
    rename.mutate(name.trim(), { onSuccess: () => toast.success('Workspace renamed') })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          aria-label="Workspace name"
          required
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="h-9 max-w-sm"
        />
        <Button type="submit" variant="outline" className="h-9" disabled={!changed || rename.isPending}>
          {rename.isPending ? 'Saving…' : 'Save'}
        </Button>
      </div>
      <FormError error={rename.error} />
    </form>
  )
}

function TransferOwnership({ workspace }: { workspace: MyWorkspace }) {
  const currentUserId = useCurrentUserId()
  const members = useWorkspaceMembers(workspace.id)
  const transfer = useTransferOwnership(workspace.id)
  const [newOwnerId, setNewOwnerId] = useState('')
  const [open, setOpen] = useState(false)

  const candidates = (members.data ?? []).filter((member) => member.userId !== currentUserId)
  const newOwner = candidates.find((member) => member.userId === newOwnerId)
  const newOwnerName = newOwner ? newOwner.displayName.trim() || newOwner.email : ''

  return (
    <>
      <SectionHeading>Transfer ownership</SectionHeading>
      <p className="mb-3 text-muted-foreground">
        A Workspace has one Owner. Hand it to another member and you become an Admin.
      </p>
      {candidates.length ? (
        <div className="flex gap-2">
          <Select value={newOwnerId} onValueChange={setNewOwnerId}>
            <SelectTrigger aria-label="New Owner" className="h-9 w-64 bg-card data-[size=default]:h-9">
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
          <Button variant="outline" className="h-9" disabled={!newOwner} onClick={() => setOpen(true)}>
            Transfer
          </Button>
        </div>
      ) : (
        <p className="text-small text-muted-foreground">Invite someone first: only a member can become the Owner.</p>
      )}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Make ${newOwnerName} the Owner?`}
        description={`${newOwnerName} becomes the Owner of ${workspace.name} and you become an Admin. Only the new Owner can give it back.`}
        confirmLabel="Transfer ownership"
        pendingLabel="Transferring…"
        onConfirm={async () => {
          await transfer.mutateAsync(newOwnerId)
          setNewOwnerId('')
          toast.success(`${newOwnerName} is now the Owner`)
        }}
      />
    </>
  )
}

function DeleteWorkspace({ workspace }: { workspace: MyWorkspace }) {
  const navigate = useNavigate()
  const deleteWorkspace = useDeleteWorkspace(workspace.id)
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')

  return (
    <>
      <p className="mb-3 text-muted-foreground">
        Deletes every Project, Env, Credential and Task in this Workspace for everyone. There is no undo.
      </p>
      <Button variant="destructive" onClick={() => setOpen(true)}>
        Delete Workspace
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setTyped('')
        }}
        title={`Delete ${workspace.name}?`}
        description="Everything in it is deleted for everyone, with no undo. Type the Workspace name to confirm."
        confirmLabel="Delete Workspace"
        pendingLabel="Deleting…"
        destructive
        confirmDisabled={typed !== workspace.name}
        onConfirm={async () => {
          await deleteWorkspace.mutateAsync()
          toast(`Deleted ${workspace.name}`)
          navigate('/', { replace: true })
        }}
      >
        <Field>
          <FieldLabel htmlFor="confirm-name">Workspace name</FieldLabel>
          <Input
            id="confirm-name"
            autoComplete="off"
            placeholder={workspace.name}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </Field>
      </ConfirmDialog>
    </>
  )
}

function LeaveWorkspace({ workspace }: { workspace: MyWorkspace }) {
  const navigate = useNavigate()
  const currentUserId = useCurrentUserId()
  const leave = useRemoveMember(workspace.id)
  const [open, setOpen] = useState(false)

  return (
    <>
      <p className="mb-3 text-muted-foreground">You lose access to its Projects until someone invites you again.</p>
      <Button variant="destructive" onClick={() => setOpen(true)}>
        Leave Workspace
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Leave ${workspace.name}?`}
        description="You lose access to this Workspace and its Projects until an Owner or Admin invites you again."
        confirmLabel="Leave Workspace"
        pendingLabel="Leaving…"
        destructive
        onConfirm={async () => {
          await leave.mutateAsync(currentUserId)
          toast(`Left ${workspace.name}`)
          navigate('/', { replace: true })
        }}
      />
    </>
  )
}
