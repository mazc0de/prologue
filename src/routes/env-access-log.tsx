import { Link, useParams } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FormError } from '@/auth/auth-layout'
import { useEnvAccessLog, type EnvAccessAction } from '@/data/envs'
import { isAdminRole, useWorkspace } from '@/data/workspaces'
import { formatDateTime, timeAgo } from '@/lib/time'

const ACTION_NAMES: Record<EnvAccessAction, string> = { reveal: 'Revealed', copy: 'Copied', update: 'Updated' }

/** Who revealed, copied or changed which Env, and when. Workspace Owners and Admins only. */
export function EnvAccessLogRoute() {
  const { workspaceId = '' } = useParams()
  const workspace = useWorkspace(workspaceId).data
  const allowed = isAdminRole(workspace?.role)

  if (!workspace) return null
  if (!allowed) {
    return (
      <>
        <PageHeader title="Env Access Log" />
        <p className="text-muted-foreground">Only the Workspace Owner and Admins can read the Env Access Log.</p>
      </>
    )
  }
  return <AccessLog workspaceId={workspaceId} />
}

function AccessLog({ workspaceId }: { workspaceId: string }) {
  const log = useEnvAccessLog(workspaceId)
  const rows = log.data?.pages.flat() ?? []

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Env Access Log"
        description="Every reveal, copy and change of an Env in this Workspace, newest first. Entries stay after an Env or Project is deleted."
      />
      {log.isError ? <FormError error={log.error} /> : null}
      {rows.length ? (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-left">
            <thead className="border-b border-border text-small text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">When</th>
                <th scope="col" className="px-4 py-2 font-medium">Person</th>
                <th scope="col" className="px-4 py-2 font-medium">Action</th>
                <th scope="col" className="px-4 py-2 font-medium">Env</th>
                <th scope="col" className="px-4 py-2 font-medium">Project</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <time dateTime={row.created_at} title={formatDateTime(row.created_at)}>
                      {timeAgo(row.created_at)}
                    </time>
                  </td>
                  <td className="max-w-56 truncate px-4 py-2.5">{row.user_email}</td>
                  <td className="px-4 py-2.5">
                    <Badge variant={row.action === 'update' ? 'secondary' : 'outline'}>{ACTION_NAMES[row.action]}</Badge>
                  </td>
                  <td className="px-4 py-2.5 font-medium">{row.env_name}</td>
                  <td className="px-4 py-2.5">
                    {row.project_id ? (
                      <Link
                        to={`/w/${workspaceId}/p/${row.project_id}/envs`}
                        className="underline-offset-4 hover:text-primary hover:underline"
                      >
                        {row.project_name}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">{row.project_name} (deleted)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : log.isSuccess ? (
        <p className="text-muted-foreground">Nobody has opened an Env yet.</p>
      ) : null}
      {log.hasNextPage ? (
        <Button variant="outline" className="mt-4" disabled={log.isFetchingNextPage} onClick={() => void log.fetchNextPage()}>
          {log.isFetchingNextPage ? 'Loading…' : 'Show older entries'}
        </Button>
      ) : null}
    </div>
  )
}
