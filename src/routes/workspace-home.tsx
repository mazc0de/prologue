import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { PlusIcon, SearchIcon } from 'lucide-react'
import { cn } from 'cn'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormError } from '@/auth/auth-layout'
import { useWorkspaceProjects } from '@/data/projects'
import { isAdminRole, useWorkspace } from '@/data/workspaces'
import { NewProjectDialog } from '@/project/new-project-dialog'
import { ProjectCard } from '@/project/project-card'

/** Workspace home: the Projects, with Active and Inactive tabs and search (HANDOFF "Navigation"). */
export function WorkspaceHomeRoute() {
  const { workspaceId = '' } = useParams()
  const workspace = useWorkspace(workspaceId).data
  const projects = useWorkspaceProjects(workspaceId)
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)

  if (!workspace) return null
  const canCreate = isAdminRole(workspace.role)
  const tab = params.get('status') === 'inactive' ? 'inactive' : 'active'
  const all = projects.data ?? []
  const counts = {
    active: all.filter((p) => p.status === 'active').length,
    inactive: all.filter((p) => p.status === 'inactive').length,
  }
  const needle = query.trim().toLowerCase()
  const shown = all.filter(
    (p) =>
      p.status === tab &&
      (!needle || p.name.toLowerCase().includes(needle) || p.description.toLowerCase().includes(needle)),
  )

  return (
    <>
      <PageHeader
        title={workspace.name}
        actions={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <PlusIcon data-icon="inline-start" />
              New Project
            </Button>
          ) : null
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Project Status" className="flex rounded-lg bg-muted p-0.5">
          {(['active', 'inactive'] as const).map((status) => (
            <button
              key={status}
              role="tab"
              aria-selected={tab === status}
              onClick={() => setParams(status === 'active' ? {} : { status }, { replace: true })}
              className={cn(
                'rounded-md px-3 py-1 text-[13px] font-medium text-muted-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                tab === status && 'bg-card text-foreground shadow-xs',
              )}
            >
              {status === 'active' ? 'Active' : 'Inactive'} <span className="tabular-nums">{counts[status]}</span>
            </button>
          ))}
        </div>
        <div className="relative ml-auto w-full max-w-xs">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search Projects"
            placeholder="Search Projects"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-9 pl-8"
          />
        </div>
      </div>

      {projects.isError ? <FormError error={projects.error} /> : null}
      {projects.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : shown.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((project) => (
            <ProjectCard key={project.id} workspaceId={workspaceId} project={project} />
          ))}
        </div>
      ) : (
        <EmptyState
          searching={Boolean(needle)}
          tab={tab}
          hasAny={all.length > 0}
          canCreate={canCreate}
          onCreate={() => setCreating(true)}
        />
      )}

      {canCreate ? <NewProjectDialog workspaceId={workspaceId} open={creating} onOpenChange={setCreating} /> : null}
    </>
  )
}

function EmptyState(props: { searching: boolean; tab: string; hasAny: boolean; canCreate: boolean; onCreate: () => void }) {
  let title = 'No Projects yet'
  let body = props.canCreate
    ? 'Create one for each piece of software: its Repository, Branches, Envs, Credentials and Board live there.'
    : 'You’ll see Projects here once an Owner or Admin adds you to one.'
  if (props.searching) {
    title = 'No matching Projects'
    body = 'Try another name, or check the other tab.'
  } else if (props.tab === 'inactive') {
    title = 'No Inactive Projects'
    body = 'Set a Project to Inactive when nobody works on it any more. It stays here, readable.'
  } else if (props.hasAny) {
    title = 'No Active Projects'
    body = 'Every Project here is Inactive.'
  }
  return (
    <div className="rounded-lg border border-dashed border-border px-6 py-12 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-pretty text-muted-foreground">{body}</p>
      {props.canCreate && !props.searching && props.tab === 'active' && !props.hasAny ? (
        <Button className="mt-4" onClick={props.onCreate}>
          <PlusIcon data-icon="inline-start" />
          New Project
        </Button>
      ) : null}
    </div>
  )
}
