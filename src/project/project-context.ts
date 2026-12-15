import { useOutletContext } from 'react-router'
import type { ProjectRole, ProjectStatus } from '@/data/projects'
import type { WorkspaceRole } from '@/data/workspaces'

export type ProjectContext = {
  project: {
    id: string
    workspace_id: string
    name: string
    description: string
    repository_url: string | null
    icon: string | null
    status: ProjectStatus
  }
  /** Effective Project Role; Workspace Owners and Admins are Editors. */
  role: ProjectRole
  canEdit: boolean
  workspaceRole: WorkspaceRole
  /** Workspace Owner or Admin: manages Project Members, deletes the Project, reads the Env Access Log. */
  isWorkspaceAdmin: boolean
}

export const useProjectContext = () => useOutletContext<ProjectContext>()
