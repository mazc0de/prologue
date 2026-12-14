import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useParams } from 'react-router'
import { CheckIcon, ChevronsUpDownIcon, MenuIcon, PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { Mark } from '@/components/brand/mark'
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
import { ROLE_NAMES, useMyInvitations, useMyWorkspaces, useWorkspace, type MyWorkspace } from '@/data/workspaces'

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
        <Rail workspace={workspace.data} />
      </aside>
      <Sheet open={railOpen} onOpenChange={setRailOpen}>
        <SheetContent side="left" showCloseButton={false} className="w-68 border-none bg-sidebar p-0 data-[side=left]:sm:max-w-68">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Workspace and Project navigation</SheetDescription>
          <Rail workspace={workspace.data} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-border px-4 py-2.5 lg:hidden">
          <Button variant="ghost" size="icon" aria-label="Open navigation" onClick={() => setRailOpen(true)}>
            <MenuIcon />
          </Button>
          <span className="truncate font-semibold">{workspace.data.name}</span>
        </header>
        <main className="flex-1 px-5 py-7 sm:px-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function Rail({ workspace }: { workspace: MyWorkspace }) {
  const invitations = useMyInvitations()
  const pendingInvitations = invitations.data?.length ?? 0

  return (
    <nav aria-label="Workspace" className="flex h-full w-full flex-col bg-sidebar p-3 text-sidebar-foreground">
      <WorkspaceSwitcher current={workspace} />
      <div className="mt-3 flex flex-col gap-0.5">
        <RailLink to={`/w/${workspace.id}`} end>
          Projects
        </RailLink>
        <RailLink to={`/w/${workspace.id}/members`}>Members</RailLink>
        <RailLink to={`/w/${workspace.id}/settings`}>Settings</RailLink>
      </div>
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
      <div className="mt-auto">
        <AccountMenu />
      </div>
    </nav>
  )
}

function RailLink({ to, end, children }: { to: string; end?: boolean; children: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'rounded-md px-2.5 py-1.5 text-[13.5px] outline-none transition-colors hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-sidebar-ring',
          isActive && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:bg-sidebar-accent',
        )
      }
    >
      {children}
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
          <Link to="/invitations">Invitations</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
