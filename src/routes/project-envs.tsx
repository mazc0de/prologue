import { useState } from 'react'
import { LockIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { DOMAIN_ICONS } from '@/components/domain-icons'
import { EmptyIcon } from '@/components/empty-icon'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { FormError } from '@/auth/auth-layout'
import { useDeleteEnv, useEnvs, type EnvSummary } from '@/data/envs'
import { timeAgo } from '@/lib/time'
import { EnvDialog, type EnvDialogMode } from '@/project/env-dialog'
import { useProjectContext } from '@/project/project-context'

/** Envs: names and variable counts for everyone; contents only for Editors, behind a fresh code. */
export function ProjectEnvsRoute() {
  const { project, canEdit } = useProjectContext()
  const envs = useEnvs(project.id)
  const remove = useDeleteEnv(project.id)
  const [open, setOpen] = useState<{ env?: EnvSummary; mode: EnvDialogMode } | null>(null)
  const [deleting, setDeleting] = useState<EnvSummary | null>(null)
  const list = envs.data ?? []

  return (
    <div className="max-w-3xl">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-xl text-pretty text-muted-foreground">
          {canEdit
            ? 'Each Env is the full .env text, stored encrypted. Opening or copying one asks for a fresh Authenticator Code every time.'
            : 'Each Env is stored encrypted. Only Editors can open them.'}
        </p>
        {canEdit ? (
          <Button onClick={() => setOpen({ mode: 'new' })}>
            <PlusIcon data-icon="inline-start" />
            New Env
          </Button>
        ) : null}
      </div>

      {envs.isError ? <FormError error={envs.error} /> : null}
      {list.length ? (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {list.map((env) => (
            <li key={env.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <LockIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{env.name}</div>
                <div className="truncate text-small text-muted-foreground">
                  <span className="tabular-nums">{env.variableCount}</span> {env.variableCount === 1 ? 'variable' : 'variables'} · updated{' '}
                  {timeAgo(env.updatedAt)}
                  {env.updatedBy ? ` by ${env.updatedBy}` : ''}
                </div>
              </div>
              {canEdit ? (
                <div className="flex items-center gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => setOpen({ env, mode: 'reveal' })}>
                    Reveal
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setOpen({ env, mode: 'copy' })}>
                    Copy
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`More actions for ${env.name}`}>
                        <MoreHorizontalIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setOpen({ env, mode: 'edit' })}>
                        <PencilIcon />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(env)}>
                        <Trash2Icon />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : envs.isSuccess ? (
        <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center">
          <EmptyIcon icon={DOMAIN_ICONS.env} />
          <p className="font-semibold">No Envs yet</p>
          <p className="mx-auto mt-1 max-w-md text-pretty text-muted-foreground">
            {canEdit ? 'Add one per deployment, such as Production and Staging.' : 'Editors add them here.'}
          </p>
        </div>
      ) : null}

      <EnvDialog
        projectId={project.id}
        workspaceId={project.workspace_id}
        env={open?.env}
        mode={open?.mode ?? null}
        onClose={() => setOpen(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(next) => !next && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        description="Its contents are deleted for good. Copy them somewhere first if you still need them."
        confirmLabel="Delete Env"
        destructive
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync(deleting.id)
          toast(`Deleted ${deleting?.name}`)
        }}
      />
    </div>
  )
}
