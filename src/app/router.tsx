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
import { ProjectLayout } from '@/project/project-layout'
import { ProjectMembersRoute } from '@/routes/project-members'
import { ProjectCredentialsRoute } from '@/routes/project-credentials'
import { ProjectEnvsRoute } from '@/routes/project-envs'
import { EnvAccessLogRoute } from '@/routes/env-access-log'
import { ProjectOverviewRoute } from '@/routes/project-overview'

const routes: RouteObject[] = [
  {
    element: <AuthGate />,
    children: [
      { path: '/', element: <StartRoute /> },
      // Rendered by AuthGate while signed out; redirect home once signed in.
      { path: '/sign-in' },
      { path: '/sign-up' },
      { path: '/new-workspace', element: <NewWorkspaceRoute /> },
      { path: '/invitations', element: <InvitationsRoute /> },
      {
        path: '/w/:workspaceId',
        element: <WorkspaceLayout />,
        children: [
          { index: true, element: <WorkspaceHomeRoute /> },
          { path: 'members', element: <WorkspaceMembersRoute /> },
          { path: 'settings', element: <WorkspaceSettingsRoute /> },
          { path: 'env-access-log', element: <EnvAccessLogRoute /> },
          {
            path: 'p/:projectId',
            element: <ProjectLayout />,
            children: [
              { index: true, element: <ProjectOverviewRoute /> },
              { path: 'envs', element: <ProjectEnvsRoute /> },
              { path: 'credentials', element: <ProjectCredentialsRoute /> },
              { path: 'members', element: <ProjectMembersRoute /> },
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
