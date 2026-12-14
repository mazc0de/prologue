import { useParams } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { isAdminRole, useWorkspace } from '@/data/workspaces'

/** Workspace home: the Project list (HANDOFF build order, step 6). */
export function WorkspaceHomeRoute() {
  const { workspaceId = '' } = useParams()
  const workspace = useWorkspace(workspaceId).data
  if (!workspace) return null
  return (
    <>
      <PageHeader title={workspace.name} />
      <div className="rounded-lg border border-dashed border-border px-6 py-12 text-center">
        <p className="font-semibold">No Projects yet</p>
        <p className="mt-1 text-muted-foreground">
          {isAdminRole(workspace.role)
            ? 'Projects you create here show up for everyone you add to them.'
            : 'You’ll see Projects here once an Owner or Admin adds you to one.'}
        </p>
      </div>
    </>
  )
}
