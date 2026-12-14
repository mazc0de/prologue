import { createBrowserRouter, type RouteObject } from 'react-router'
import { AuthGate } from '@/auth/auth-gate'
import { InvitationsRoute } from '@/routes/invitations'
import { NewWorkspaceRoute } from '@/routes/new-workspace'
import { NotFoundRoute } from '@/routes/not-found'
import { StartRoute } from '@/routes/start'
import { WorkspaceHomeRoute } from '@/routes/workspace-home'
import { WorkspaceMembersRoute } from '@/routes/workspace-members'
import { WorkspaceSettingsRoute } from '@/routes/workspace-settings'
import { WorkspaceLayout } from '@/workspace/workspace-layout'

// Project pages load on demand: the Board alone brings drag and drop and Markdown.
const routes: RouteObject[] = [
  {
    element: <AuthGate />,
    children: [
      { path: '/', element: <StartRoute /> },
      // Rendered by AuthGate while signed out; redirect home once signed in.
      { path: '/sign-in' },
      { path: '/sign-up' },
      { path: '/forgot-password' },
      { path: '/new-workspace', element: <NewWorkspaceRoute /> },
      { path: '/invitations', element: <InvitationsRoute /> },
      {
        path: '/w/:workspaceId',
        element: <WorkspaceLayout />,
        children: [
          { index: true, element: <WorkspaceHomeRoute /> },
          { path: 'members', element: <WorkspaceMembersRoute /> },
          { path: 'settings', element: <WorkspaceSettingsRoute /> },
          { path: 'account', lazy: async () => ({ Component: (await import('@/routes/account')).AccountRoute }) },
          {
            path: 'env-access-log',
            lazy: async () => ({ Component: (await import('@/routes/env-access-log')).EnvAccessLogRoute }),
          },
          {
            path: 'p/:projectId',
            lazy: async () => ({ Component: (await import('@/project/project-layout')).ProjectLayout }),
            children: [
              {
                index: true,
                lazy: async () => ({ Component: (await import('@/routes/project-overview')).ProjectOverviewRoute }),
              },
              { path: 'board', lazy: async () => ({ Component: (await import('@/routes/project-board')).ProjectBoardRoute }) },
              {
                path: 'releases',
                lazy: async () => ({ Component: (await import('@/routes/project-releases')).ProjectReleasesRoute }),
              },
              {
                path: 'notes',
                lazy: async () => ({ Component: (await import('@/routes/project-notes')).ProjectNotesRoute }),
                children: [
                  {
                    index: true,
                    lazy: async () => ({ Component: (await import('@/routes/project-notes')).ProjectNotesIndexRoute }),
                  },
                  { path: ':noteId', lazy: async () => ({ Component: (await import('@/routes/project-note')).ProjectNoteRoute }) },
                ],
              },
              { path: 'envs', lazy: async () => ({ Component: (await import('@/routes/project-envs')).ProjectEnvsRoute }) },
              {
                path: 'credentials',
                lazy: async () => ({ Component: (await import('@/routes/project-credentials')).ProjectCredentialsRoute }),
              },
              { path: 'members', lazy: async () => ({ Component: (await import('@/routes/project-members')).ProjectMembersRoute }) },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundRoute /> },
    ],
  },
]

if (import.meta.env.DEV) {
  routes.unshift({
    path: '/dev/theme',
    lazy: async () => ({ Component: (await import('@/routes/dev-theme')).DevThemeRoute }),
  })
}

export const router = createBrowserRouter(routes)
