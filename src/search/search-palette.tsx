import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Command as CommandPrimitive } from 'cmdk'
import { ExternalLinkIcon, SearchIcon, type LucideIcon } from 'lucide-react'
import { DOMAIN_ICONS } from '@/components/domain-icons'
import { ProjectIcon } from '@/components/project-icon'
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useWorkspaceProjects } from '@/data/projects'
import { MIN_SEARCH_LENGTH, useWorkspaceSearch, type SearchKind, type SearchResult } from '@/data/search'
import { useDebouncedValue } from '@/lib/use-debounced-value'
import { groupResults, SEARCH_GROUPS, searchTarget } from '@/search/search-target'

const ICONS: Record<SearchKind, LucideIcon> = {
  project: DOMAIN_ICONS.project,
  task: DOMAIN_ICONS.task,
  note: DOMAIN_ICONS.note,
  release: DOMAIN_ICONS.release,
  credential: DOMAIN_ICONS.credential,
  env: DOMAIN_ICONS.env,
  branch: DOMAIN_ICONS.branch,
  quick_link: DOMAIN_ICONS.quickLink,
}

/** Cmd+K: search everything you can see in this Workspace and jump to it. */
export function SearchPalette({
  workspaceId,
  open,
  onOpenChange,
}: {
  workspaceId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="top-[15%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">
          Search Projects, Tasks, Notes, Releases, Credentials, Envs, Branches and Quick Links in this Workspace.
        </DialogDescription>
        {open ? <SearchBody workspaceId={workspaceId} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function SearchBody({ workspaceId, onDone }: { workspaceId: string; onDone: () => void }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const debounced = useDebouncedValue(query, 150)
  const searching = query.trim().length >= MIN_SEARCH_LENGTH
  const search = useWorkspaceSearch(workspaceId, debounced)
  const projects = useWorkspaceProjects(workspaceId)
  const results = searching ? (search.data ?? []) : []
  const waiting = searching && (search.isFetching || debounced !== query)
  const iconOf = (projectId: string) => projects.data?.find((project) => project.id === projectId)?.icon ?? null

  function go(result: SearchResult) {
    const target = searchTarget(workspaceId, result)
    onDone()
    if ('url' in target) window.open(target.url, '_blank', 'noopener,noreferrer')
    else navigate(target.path)
  }

  return (
    <Command shouldFilter={false} loop className="rounded-none! bg-popover p-0">
      <div className="flex items-center gap-2.5 border-b border-border px-4">
        <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
        <CommandPrimitive.Input
          autoFocus
          value={query}
          onValueChange={setQuery}
          placeholder="Search Projects, Tasks, Notes, Credentials…"
          aria-label="Search this Workspace"
          className="h-12 w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
        />
        {waiting ? <span className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-muted border-t-primary" /> : null}
      </div>
      <CommandList className="max-h-[min(26rem,60dvh)] p-1.5">
        {searching ? (
          <>
            {!waiting && search.isSuccess ? (
              <CommandEmpty className="text-muted-foreground">Nothing matches “{query.trim()}”.</CommandEmpty>
            ) : null}
            {search.isError ? <p className="px-3 py-6 text-center text-small text-destructive">{search.error.message}</p> : null}
            {groupResults(results).map(([kind, items]) => (
              <CommandGroup key={kind} heading={SEARCH_GROUPS[kind]}>
                {items.map((result) => (
                  <ResultItem
                    key={`${kind}:${result.id}`}
                    result={result}
                    projectIcon={iconOf(result.project_id)}
                    onSelect={() => go(result)}
                  />
                ))}
              </CommandGroup>
            ))}
          </>
        ) : projects.data?.length ? (
          <CommandGroup heading="Jump to a Project">
            {projects.data.slice(0, 8).map((project) => {
              const result: SearchResult = {
                kind: 'project',
                id: project.id,
                project_id: project.id,
                project_name: project.name,
                title: project.name,
                detail: project.description,
                url: null,
              }
              return <ResultItem key={project.id} result={result} projectIcon={project.icon} onSelect={() => go(result)} />
            })}
          </CommandGroup>
        ) : (
          <p className="px-3 py-6 text-center text-small text-muted-foreground">Type to search this Workspace.</p>
        )}
      </CommandList>
      <div className="flex gap-4 border-t border-border px-4 py-2 text-[12px] text-muted-foreground">
        <span>
          <Kbd>↑</Kbd> <Kbd>↓</Kbd> to move
        </span>
        <span>
          <Kbd>↵</Kbd> to open
        </span>
        <span>
          <Kbd>esc</Kbd> to close
        </span>
      </div>
    </Command>
  )
}

function ResultItem({
  result,
  projectIcon,
  onSelect,
}: {
  result: SearchResult
  /** The Project's chosen icon name; a Project result wears its own icon instead of the generic one. */
  projectIcon: string | null
  onSelect: () => void
}) {
  const Icon = ICONS[result.kind]
  return (
    <CommandItem value={`${result.kind}:${result.id}`} onSelect={onSelect} className="items-start gap-3 px-2.5 py-2">
      {result.kind === 'project' ? (
        <ProjectIcon project={{ id: result.project_id, icon: projectIcon }} className="mt-0.5 text-muted-foreground" />
      ) : (
        <Icon className="mt-0.5 text-muted-foreground" />
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className={result.kind === 'release' || result.kind === 'branch' ? 'truncate font-mono text-[13px]' : 'truncate'}>
            {result.title}
          </span>
          {result.kind === 'quick_link' ? <ExternalLinkIcon className="size-3! self-center text-muted-foreground" /> : null}
        </span>
        {result.detail ? <span className="block truncate text-small text-muted-foreground">{result.detail}</span> : null}
      </span>
      {result.kind !== 'project' ? (
        <span className="max-w-[35%] shrink-0 truncate pt-px text-small text-muted-foreground">{result.project_name}</span>
      ) : null}
    </CommandItem>
  )
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-border bg-muted px-1 font-sans text-[11px]">{children}</kbd>
}
