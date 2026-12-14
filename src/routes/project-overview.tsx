import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { MoreHorizontalIcon, PencilIcon, PlusIcon, Trash2Icon, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DOMAIN_ICONS } from '@/components/domain-icons'
import { Fact, FactCopyAction, FactLinkAction } from '@/components/fact/fact'
import { PersonAvatar } from '@/components/person-avatar'
import { TaskTray } from '@/components/task-tray/task-tray'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { FormError } from '@/auth/auth-layout'
import { useBoard } from '@/data/board'
import {
  PROJECT_ROLE_NAMES,
  useBranches,
  useDeleteBranch,
  useDeleteQuickLink,
  useProjectMembers,
  useQuickLinks,
  useSaveBranch,
  useSaveQuickLink,
  type Branch,
  type QuickLink,
} from '@/data/projects'
import { useReleases } from '@/data/releases'
import { runningNow } from '@/lib/running-now'
import { openTaskCount, trayCells } from '@/lib/tray'
import { FactDialog, type FactField } from '@/project/fact-dialog'
import { useProjectContext } from '@/project/project-context'
import { RunningNow } from '@/project/running-now'

/** Overview: Repository, Branches and Quick Links on the left; the Board and Project Members on the right. */
export function ProjectOverviewRoute() {
  return (
    <div className="grid gap-x-6 gap-y-8 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col">
        <RepositorySection />
        <BranchesSection />
        <QuickLinksSection />
      </div>
      <aside className="flex flex-col gap-4">
        <BoardCard />
        <ReleasesCard />
        <MembersCard />
      </aside>
    </div>
  )
}

function SectionHead({ title, icon: Icon, count, action }: { title: string; icon: LucideIcon; count?: number; action?: ReactNode }) {
  return (
    <div className="mt-5 mb-1.5 flex min-h-7 items-center justify-between first:mt-0">
      <h2 className="flex items-center gap-1.5 text-section text-muted-foreground">
        <Icon aria-hidden className="size-4" />
        {title}
        {count !== undefined ? <span className="tabular-nums"> · {count}</span> : null}
      </h2>
      {action}
    </div>
  )
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick} className="text-primary">
      <PlusIcon data-icon="inline-start" />
      {label}
    </Button>
  )
}

/** A Fact with an Edit/Delete menu beside it for Editors. */
function EditableFact({
  fact,
  canEdit,
  name,
  onEdit,
  onDelete,
}: {
  fact: ReactNode
  canEdit: boolean
  name: string
  onEdit: () => void
  onDelete: () => void
}) {
  if (!canEdit) return fact
  return (
    <div className="flex items-center gap-1">
      <div className="min-w-0 flex-1">{fact}</div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${name}`} className="text-muted-foreground">
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onEdit}>
            <PencilIcon />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2Icon />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function displayUrl(url: string) {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '')
}

function RepositorySection() {
  const { project } = useProjectContext()
  const url = project.repository_url
  return (
    <section>
      <SectionHead title="Repository" icon={DOMAIN_ICONS.repository} />
      {url ? (
        <Fact
          mono
          name={
            <a href={url} target="_blank" rel="noreferrer noopener" className="underline-offset-4 hover:underline">
              {displayUrl(url)}
            </a>
          }
          gloss="One Repository per Project"
          action={<FactCopyAction value={url} />}
        />
      ) : (
        <p className="text-muted-foreground">No Repository yet. Add its URL from the Project’s Edit details.</p>
      )}
    </section>
  )
}

const BRANCH_FIELDS: FactField[] = [
  { key: 'name', label: 'Branch name', required: true, mono: true, placeholder: 'main', maxLength: 200 },
  { key: 'description', label: 'What it’s for', placeholder: 'Production, protected', maxLength: 500 },
]

function BranchesSection() {
  const { project, canEdit } = useProjectContext()
  const branches = useBranches(project.id)
  const save = useSaveBranch(project.id)
  const remove = useDeleteBranch(project.id)
  const [editing, setEditing] = useState<Branch | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Branch | null>(null)
  const list = branches.data ?? []

  return (
    <section>
      <SectionHead
        title="Branches"
        icon={DOMAIN_ICONS.branch}
        count={list.length}
        action={canEdit ? <AddButton label="Add Branch" onClick={() => setEditing('new')} /> : null}
      />
      {branches.isError ? <FormError error={branches.error} /> : null}
      <div className="flex flex-col gap-1.5">
        {list.map((branch) => (
          <EditableFact
            key={branch.id}
            canEdit={canEdit}
            name={branch.name}
            onEdit={() => setEditing(branch)}
            onDelete={() => setDeleting(branch)}
            fact={
              <Fact mono name={branch.name} gloss={branch.description || undefined} action={<FactCopyAction value={branch.name} />} />
            }
          />
        ))}
        {branches.isSuccess && !list.length ? (
          <p className="text-muted-foreground">No Branches listed. Record the ones the team uses, and what each is for.</p>
        ) : null}
      </div>
      <FactDialog
        title={editing === 'new' ? 'Add Branch' : 'Edit Branch'}
        fields={BRANCH_FIELDS}
        initial={editing && editing !== 'new' ? { name: editing.name, description: editing.description } : {}}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        onSave={(values) =>
          save.mutateAsync({
            id: editing && editing !== 'new' ? editing.id : undefined,
            name: values.name ?? '',
            description: values.description ?? '',
          })
        }
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete the Branch “${deleting?.name}”?`}
        description="It’s removed from this list only; the Repository isn’t touched."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync(deleting.id)
          toast('Branch deleted')
        }}
      />
    </section>
  )
}

const QUICK_LINK_FIELDS: FactField[] = [
  { key: 'name', label: 'Name', required: true, placeholder: 'API docs', maxLength: 80 },
  { key: 'url', label: 'URL', required: true, mono: true, type: 'url', placeholder: 'https://' },
  { key: 'description', label: 'Description', placeholder: 'Swagger for the Payment Gateway API', maxLength: 500 },
]

function QuickLinksSection() {
  const { project, canEdit } = useProjectContext()
  const links = useQuickLinks(project.id)
  const save = useSaveQuickLink(project.id)
  const remove = useDeleteQuickLink(project.id)
  const [editing, setEditing] = useState<QuickLink | 'new' | null>(null)
  const [deleting, setDeleting] = useState<QuickLink | null>(null)
  const list = links.data ?? []

  return (
    <section>
      <SectionHead
        title="Quick Links"
        icon={DOMAIN_ICONS.quickLink}
        count={list.length}
        action={canEdit ? <AddButton label="Add Quick Link" onClick={() => setEditing('new')} /> : null}
      />
      {links.isError ? <FormError error={links.error} /> : null}
      <div className="flex flex-col gap-1.5">
        {list.map((link) => (
          <EditableFact
            key={link.id}
            canEdit={canEdit}
            name={link.name}
            onEdit={() => setEditing(link)}
            onDelete={() => setDeleting(link)}
            fact={<Fact name={link.name} gloss={link.description || displayUrl(link.url)} action={<FactLinkAction href={link.url} />} />}
          />
        ))}
        {links.isSuccess && !list.length ? (
          <p className="text-muted-foreground">No Quick Links. Add design files, API docs, dashboards: anything that isn’t the Repository.</p>
        ) : null}
      </div>
      <FactDialog
        title={editing === 'new' ? 'Add Quick Link' : 'Edit Quick Link'}
        fields={QUICK_LINK_FIELDS}
        initial={editing && editing !== 'new' ? { name: editing.name, url: editing.url, description: editing.description } : {}}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        onSave={(values) =>
          save.mutateAsync({
            id: editing && editing !== 'new' ? editing.id : undefined,
            name: values.name ?? '',
            url: values.url ?? '',
            description: values.description ?? '',
          })
        }
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete “${deleting?.name}”?`}
        description="The Quick Link is removed for everyone on this Project."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync(deleting.id)
          toast('Quick Link deleted')
        }}
      />
    </section>
  )
}

function BoardCard() {
  const { project } = useProjectContext()
  const board = useBoard(project.id)
  const columns = board.data?.columns ?? []
  const tasks = board.data?.tasks ?? []
  const cells = trayCells(columns, tasks)
  const open = openTaskCount(cells)

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-section text-muted-foreground">
          <DOMAIN_ICONS.board aria-hidden className="size-4" />
          Board
        </h2>
        <Link to="board" className="text-small font-medium text-primary underline-offset-4 hover:underline">
          Open Board
        </Link>
      </div>
      <p className="my-1 text-2xl font-bold tabular-nums">
        {open} <span className="text-body font-normal text-muted-foreground">Open {open === 1 ? 'Task' : 'Tasks'}</span>
      </p>
      {tasks.length ? (
        <TaskTray cells={cells} size="lg" max={36} className="my-2.5" />
      ) : (
        <p className="my-2 text-small text-muted-foreground">No Tasks yet.</p>
      )}
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-small text-muted-foreground">
        {columns.map((column) => (
          <span key={column.id}>
            {column.name} <span className="tabular-nums">{tasks.filter((task) => task.column_id === column.id).length}</span>
          </span>
        ))}
      </div>
    </section>
  )
}

function ReleasesCard() {
  const { project } = useProjectContext()
  const releases = useReleases(project.id)
  const running = runningNow(releases.data ?? [])
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-section text-muted-foreground">
          <DOMAIN_ICONS.release aria-hidden className="size-4" />
          Running now
        </h2>
        <Link to="releases" className="text-small font-medium text-primary underline-offset-4 hover:underline">
          Releases
        </Link>
      </div>
      {running.length ? (
        <RunningNow releases={running} compact />
      ) : releases.isSuccess ? (
        <p className="text-small text-muted-foreground">No Releases logged yet.</p>
      ) : null}
    </section>
  )
}

function MembersCard() {
  const { project } = useProjectContext()
  const members = useProjectMembers(project.id)
  const list = members.data ?? []
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-section text-muted-foreground">
          <DOMAIN_ICONS.members aria-hidden className="size-4" />
          Project Members <span className="tabular-nums">· {list.length}</span>
        </h2>
        <Link to="members" className="text-small font-medium text-primary underline-offset-4 hover:underline">
          Manage
        </Link>
      </div>
      <ul className="flex flex-col gap-2">
        {list.map((member) => {
          const name = member.displayName.trim() || member.email
          return (
            <li key={member.userId} className="flex items-center gap-2.5">
              <PersonAvatar name={name} className="size-7 text-[11px]" />
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <span className="text-small text-muted-foreground">{PROJECT_ROLE_NAMES[member.role]}</span>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-small text-muted-foreground">Workspace Owners and Admins can also open every Project as Editors.</p>
    </section>
  )
}
