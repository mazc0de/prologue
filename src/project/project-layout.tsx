import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router'
import { CirclePauseIcon, CirclePlayIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { DOMAIN_ICONS } from '@/components/domain-icons'
import { ProjectIcon } from '@/components/project-icon'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { FormError } from '@/auth/auth-layout'
import { useDeleteProject, useProject, useProjectRole, useUpdateProject } from '@/data/projects'
import { isAdminRole, useWorkspace } from '@/data/workspaces'
import { EditProjectDialog } from '@/project/edit-project-dialog'
import type { ProjectContext } from '@/project/project-context'
import { StatusPill } from '@/project/status-pill'

const TABS = [
  { to: '', label: 'Overview', icon: DOMAIN_ICONS.overview, end: true },
  { to: 'board', label: 'Board', icon: DOMAIN_ICONS.board },
  { to: 'releases', label: 'Releases', icon: DOMAIN_ICONS.release },
  { to: 'notes', label: 'Notes', icon: DOMAIN_ICONS.note },
  { to: 'envs', label: 'Envs', icon: DOMAIN_ICONS.env },
  { to: 'credentials', label: 'Credentials', icon: DOMAIN_ICONS.credential },
  { to: 'members', label: 'Members', icon: DOMAIN_ICONS.members },
] as const

/** `/w/:workspaceId/p/:projectId`: title block, tabs, then the tab's content (DESIGN.md "Layout"). */
export function ProjectLayout() {
  const { workspaceId = '', projectId = '' } = useParams()
  const workspace = useWorkspace(workspaceId).data
  const project = useProject(projectId)
  const role = useProjectRole(projectId)

  if (project.isPending || role.isPending || !workspace) return <div aria-busy="true" />
  if (project.isError) return <FormError error={project.error} />
  if (!project.data || !role.data || project.data.workspace_id !== workspaceId) {
    return (
      <div className="max-w-lg">
        <h1 className="text-title">Project not found</h1>
        <p className="mt-1 text-muted-foreground">It was deleted, or you aren’t a Project Member.</p>
        <Link to={`/w/${workspaceId}`} className="mt-4 inline-block font-medium text-primary underline-offset-4 hover:underline">
          Back to Projects
        </Link>
      </div>
    )
  }

  const context: ProjectContext = {
    project: project.data,
    role: role.data,
    canEdit: role.data === 'editor',
    workspaceRole: workspace.role,
    isWorkspaceAdmin: isAdminRole(workspace.role),
  }

  return (
    <>
      <ProjectHeader context={context} />
      <nav aria-label="Project" className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-border px-1">
        {TABS.map((tab) => (
          <NavLink
            key={tab.label}
            to={tab.to}
            end={'end' in tab}
            className={({ isActive }) =>
              cn(
                '-mb-px flex items-center gap-1.5 border-b-2 border-transparent px-2.5 pt-1 pb-2.5 text-[13.5px] font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:underline',
                isActive && 'border-primary text-foreground',
              )
            }
          >
            {({ isActive }) => (
              <>
                <tab.icon aria-hidden className={cn('size-4 shrink-0', isActive && 'text-primary')} />
                {tab.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <Outlet context={context} />
    </>
  )
}

function ProjectHeader({ context }: { context: ProjectContext }) {
  const { project, canEdit, isWorkspaceAdmin } = context
  const navigate = useNavigate()
  const update = useUpdateProject(project.id, project.workspace_id)
  const remove = useDeleteProject(project.id, project.workspace_id)
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const [typed, setTyped] = useState('')
  const inactive = project.status === 'inactive'

  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        <ProjectIcon project={project} variant="tile" className="size-10 rounded-lg" />
        <div className="min-w-0 pt-0.5">
          <h1 className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-title">
            <span className="min-w-0 break-words">{project.name}</span>
            <StatusPill status={project.status} />
          </h1>
          {project.description ? <p className="mt-1 max-w-2xl text-pretty text-muted-foreground">{project.description}</p> : null}
        </div>
      </div>
      {canEdit ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Project actions">
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onSelect={() => setDialog('edit')}>
              <PencilIcon />
              Edit details
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                update.mutate(
                  { status: inactive ? 'active' : 'inactive' },
                  {
                    onSuccess: () => toast(`${project.name} is now ${inactive ? 'Active' : 'Inactive'}`),
                    onError: (error) => toast.error(error.message),
                  },
                )
              }
            >
              {inactive ? <CirclePlayIcon /> : <CirclePauseIcon />}
              {inactive ? 'Mark Active' : 'Mark Inactive'}
            </DropdownMenuItem>
            {isWorkspaceAdmin ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setDialog('delete')}>
                  <Trash2Icon />
                  Delete Project
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}

      <EditProjectDialog project={project} open={dialog === 'edit'} onOpenChange={(open) => setDialog(open ? 'edit' : null)} />
      <ConfirmDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => {
          setDialog(open ? 'delete' : null)
          if (!open) setTyped('')
        }}
        title={`Delete ${project.name}?`}
        description={
          <>
            Its Branches, Quick Links, Credentials, Envs, Releases, Notes and Board are deleted for everyone, with no undo. Marking it
            Inactive keeps everything. Type the Project name to confirm.
          </>
        }
        confirmLabel="Delete Project"
        pendingLabel="Deleting…"
        destructive
        confirmDisabled={typed !== project.name}
        onConfirm={async () => {
          await remove.mutateAsync(typed)
          toast(`Deleted ${project.name}`)
          navigate(`/w/${project.workspace_id}`, { replace: true })
        }}
      >
        <Field>
          <FieldLabel htmlFor="confirm-project-name">Project name</FieldLabel>
          <Input
            id="confirm-project-name"
            autoComplete="off"
            placeholder={project.name}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </Field>
      </ConfirmDialog>
    </div>
  )
}
