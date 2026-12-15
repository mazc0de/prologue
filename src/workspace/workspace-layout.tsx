import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useParams } from 'react-router'
import {
  CheckIcon,
  ChevronsUpDownIcon,
  CircleUserIcon,
  LogOutIcon,
  MailIcon,
  MenuIcon,
  PlusIcon,
  SearchIcon,
  type LucideIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { Mark } from '@/components/brand/mark'
import { DOMAIN_ICONS } from '@/components/domain-icons'
import { ProjectIcon } from '@/components/project-icon'
import { PersonAvatar } from '@/components/person-avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { useAuth } from '@/auth/auth-context'
import { personName, useProfile, useUpdateProfile } from '@/data/profile'
import { isAdminRole, ROLE_NAMES, useMyInvitations, useMyWorkspaces, useWorkspace, type MyWorkspace } from '@/data/workspaces'
import { useWorkspaceProjects, type ProjectSummary } from '@/data/projects'
import { TaskTray } from '@/components/task-tray/task-tray'

const SearchPalette = lazy(async () => ({ default: (await import('@/search/search-palette')).SearchPalette }))
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** `/w/:workspaceId`: the app shell. Charcoal rail on the left (behind a toggle below lg), page on the right. */
export function WorkspaceLayout() {
  const { workspaceId = '' } = useParams()
  const workspace = useWorkspace(workspaceId)
  const profile = useProfile()
  const updateProfile = useUpdateProfile()
  const { pathname } = useLocation()
  // The mobile rail is open for the page it was opened on, so navigating closes it.
  const [railOpenAt, setRailOpenAt] = useState<string | null>(null)
  const railOpen = railOpenAt === pathname
  const setRailOpen = (open: boolean) => setRailOpenAt(open ? pathname : null)
  // Mounted on first use, so the palette's code loads only when someone searches.
  const [search, setSearch] = useState<'closed' | 'open' | 'never'>('never')
  const openSearch = () => {
    setRailOpenAt(null)
    setSearch('open')
  }

  // Cmd+K (Ctrl+K elsewhere) toggles search from anywhere in the Workspace.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== 'k' || !(isMac ? event.metaKey : event.ctrlKey) || event.altKey || event.shiftKey) return
      event.preventDefault()
      setRailOpenAt(null)
      setSearch((current) => (current === 'open' ? 'closed' : 'open'))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Remember this Workspace as the last used one (HANDOFF "Navigation").
  const lastWorkspaceId = profile.data?.last_workspace_id
  const { mutate: rememberWorkspace } = updateProfile
  useEffect(() => {
    if (workspace.data && profile.isSuccess && lastWorkspaceId !== workspace.data.id) {
      rememberWorkspace({ last_workspace_id: workspace.data.id })
    }
  }, [workspace.data, profile.isSuccess, lastWorkspaceId, rememberWorkspace])

  if (workspace.isPending) return <div className="min-h-dvh bg-background" aria-busy="true" />
  if (!workspace.data) return <Navigate to="/" replace />

  return (
    <div className="flex min-h-dvh bg-background">
      <aside className="sticky top-0 hidden h-dvh w-68 shrink-0 lg:flex">
        <Rail workspace={workspace.data} onSearch={openSearch} />
      </aside>
      <Sheet open={railOpen} onOpenChange={setRailOpen}>
        <SheetContent side="left" showCloseButton={false} className="w-68 border-none bg-sidebar p-0 data-[side=left]:sm:max-w-68">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Workspace and Project navigation</SheetDescription>
          <Rail workspace={workspace.data} onSearch={openSearch} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-border px-4 py-2.5 lg:hidden">
          <Button variant="ghost" size="icon" aria-label="Open navigation" onClick={() => setRailOpen(true)}>
            <MenuIcon />
          </Button>
          <span className="min-w-0 flex-1 truncate font-semibold">{workspace.data.name}</span>
          <Button variant="ghost" size="icon" aria-label="Search" onClick={openSearch}>
            <SearchIcon />
          </Button>
        </header>
        <main className="flex-1 px-5 py-7 sm:px-10">
          <Outlet />
        </main>
      </div>
      {search !== 'never' ? (
        <Suspense fallback={null}>
          <SearchPalette
            workspaceId={workspace.data.id}
            open={search === 'open'}
            onOpenChange={(open) => setSearch(open ? 'open' : 'closed')}
          />
        </Suspense>
      ) : null}
    </div>
  )
}

function Rail({ workspace, onSearch }: { workspace: MyWorkspace; onSearch: () => void }) {
  const invitations = useMyInvitations()
  const pendingInvitations = invitations.data?.length ?? 0

  return (
    <nav aria-label="Workspace" className="flex h-full w-full flex-col bg-sidebar p-3 text-sidebar-foreground">
      <WorkspaceSwitcher current={workspace} />
      <button
        type="button"
        onClick={onSearch}
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        className="mx-1 mt-3 flex items-center gap-2 rounded-lg bg-sidebar-input px-2.5 py-1.5 text-left text-[13px] text-sidebar-muted outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
      >
        <SearchIcon className="size-3.5" />
        <span className="flex-1">Search</span>
        <kbd className="font-sans text-[11px]">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <div className="mt-3 flex flex-col gap-0.5">
        <RailLink to={`/w/${workspace.id}`} end icon={DOMAIN_ICONS.project}>
          Projects
        </RailLink>
        <RailLink to={`/w/${workspace.id}/members`} icon={DOMAIN_ICONS.members}>
          Members
        </RailLink>
        {isAdminRole(workspace.role) ? (
          <RailLink to={`/w/${workspace.id}/env-access-log`} icon={DOMAIN_ICONS.envAccessLog}>
            Env Access Log
          </RailLink>
        ) : null}
        <RailLink to={`/w/${workspace.id}/settings`} icon={DOMAIN_ICONS.settings}>
          Settings
        </RailLink>
      </div>
      <RailProjects workspaceId={workspace.id} />
      {pendingInvitations > 0 ? (
        <Link
          to="/invitations"
          className="mx-1 mt-4 rounded-lg bg-sidebar-input px-3 py-2.5 text-[13px] outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <span className="font-semibold text-white">
            {pendingInvitations} pending Invitation{pendingInvitations === 1 ? '' : 's'}
          </span>
          <span className="block text-sidebar-muted">Accept or decline</span>
        </Link>
      ) : null}
      <div className="mt-auto pt-3">
        <AccountMenu />
      </div>
    </nav>
  )
}

function RailProjects({ workspaceId }: { workspaceId: string }) {
  const projects = useWorkspaceProjects(workspaceId)
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const all = projects.data ?? []
  const matching = needle ? all.filter((p) => p.name.toLowerCase().includes(needle)) : all
  const active = matching.filter((p) => p.status === 'active')
  const inactive = matching.filter((p) => p.status === 'inactive')

  if (!all.length) return null

  return (
    <div className="-mx-1 mt-4 flex min-h-0 flex-1 flex-col overflow-y-auto px-1">
      <input
        type="search"
        aria-label="Filter Projects"
        placeholder="Filter Projects"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="mx-1 mb-2 rounded-lg bg-sidebar-input px-2.5 py-1.5 text-[13px] text-sidebar-foreground outline-none placeholder:text-sidebar-muted focus-visible:ring-2 focus-visible:ring-sidebar-ring"
      />
      <RailProjectGroup title="Active" projects={active} workspaceId={workspaceId} />
      {inactive.length ? <RailProjectGroup title="Inactive" projects={inactive} workspaceId={workspaceId} muted /> : null}
      {needle && !matching.length ? <p className="px-2.5 py-1.5 text-[13px] text-sidebar-muted">No matching Projects</p> : null}
    </div>
  )
}

function RailProjectGroup({
  title,
  projects,
  workspaceId,
  muted,
}: {
  title: string
  projects: ProjectSummary[]
  workspaceId: string
  muted?: boolean
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="px-2.5 pt-3 pb-1 text-[12px] text-sidebar-muted">
        {title} · <span className="tabular-nums">{projects.length}</span>
      </div>
      {projects.map((project) => (
        <NavLink
          key={project.id}
          to={`/w/${workspaceId}/p/${project.id}`}
          className={({ isActive }) =>
            cn(
              'flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-[13.5px] outline-none transition-colors hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-sidebar-ring',
              muted && 'text-sidebar-muted',
              isActive && 'bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent',
            )
          }
        >
          <span className="flex min-w-0 items-center gap-2">
            <ProjectIcon project={project} className="size-4 shrink-0 text-sidebar-muted" />
            <span className="truncate">{project.name}</span>
          </span>
          <TaskTray cells={project.cells} tone="rail" max={8} className={cn('shrink-0', muted && 'opacity-50')} />
        </NavLink>
      ))}
    </div>
  )
}

function RailLink({ to, end, icon: Icon, children }: { to: string; end?: boolean; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'group/rail flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13.5px] outline-none transition-colors hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-sidebar-ring',
          isActive && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:bg-sidebar-accent',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon aria-hidden className={cn('size-4 shrink-0', isActive ? 'text-sidebar-primary' : 'text-sidebar-muted')} />
          {children}
        </>
      )}
    </NavLink>
  )
}

function WorkspaceSwitcher({ current }: { current: MyWorkspace }) {
  const workspaces = useMyWorkspaces()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left outline-none hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[state=open]:bg-sidebar-accent">
        <Mark size={20} tone="rail" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-white">{current.name}</span>
          <span className="block text-[12px] text-sidebar-muted">{ROLE_NAMES[current.role]}</span>
        </span>
        <ChevronsUpDownIcon className="size-4 text-sidebar-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="text-small text-muted-foreground">Workspaces</DropdownMenuLabel>
        {(workspaces.data ?? []).map((workspace) => (
          <DropdownMenuItem key={workspace.id} asChild>
            <Link to={`/w/${workspace.id}`}>
              <span className="min-w-0 flex-1 truncate">{workspace.name}</span>
              {workspace.id === current.id ? <CheckIcon className="text-primary" /> : null}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/new-workspace">
            <PlusIcon />
            Create Workspace
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function AccountMenu() {
  const { workspaceId = '' } = useParams()
  const { signOut } = useAuth()
  const profile = useProfile()
  const name = profile.data ? personName(profile.data) : ''
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left outline-none hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[state=open]:bg-sidebar-accent">
        <PersonAvatar name={name} className="size-7 bg-sidebar-accent text-[11px] text-sidebar-foreground" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-white">{name}</span>
          {profile.data?.display_name ? (
            <span className="block truncate text-[12px] text-sidebar-muted">{profile.data.email}</span>
          ) : null}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuItem asChild>
          <Link to={`/w/${workspaceId}/account`}>
            <CircleUserIcon />
            Your account
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/invitations">
            <MailIcon />
            Invitations
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOutIcon />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
