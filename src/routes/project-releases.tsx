import { useState } from 'react'
import { MoreHorizontalIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { DOMAIN_ICONS } from '@/components/domain-icons'
import { EmptyIcon } from '@/components/empty-icon'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Markdown } from '@/components/markdown'
import { SectionHeading } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { FormError } from '@/auth/auth-layout'
import { useDeleteRelease, useReleases, type Release } from '@/data/releases'
import { runningNow } from '@/lib/running-now'
import { formatDay } from '@/lib/time'
import { useProjectContext } from '@/project/project-context'
import { RunningNow } from '@/project/running-now'
import { ReleaseDialog } from '@/project/release-dialog'

/** Releases: what runs where right now, then the full log. */
export function ProjectReleasesRoute() {
  const { project, canEdit } = useProjectContext()
  const releases = useReleases(project.id)
  const remove = useDeleteRelease(project.id)
  const [editing, setEditing] = useState<Release | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Release | null>(null)
  const log = releases.data ?? []
  const running = runningNow(log)

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-xl text-pretty text-muted-foreground">
          Which version runs where, and what changed in each Release.
        </p>
        {canEdit ? (
          <Button onClick={() => setEditing('new')}>
            <PlusIcon data-icon="inline-start" />
            Log Release
          </Button>
        ) : null}
      </div>

      {releases.isError ? <FormError error={releases.error} /> : null}
      {log.length ? (
        <>
          <SectionHeading>Running now</SectionHeading>
          <RunningNow releases={running} />
          <SectionHeading count={log.length}>Log</SectionHeading>
          <ol className="flex flex-col gap-3">
            {log.map((release) => (
              <li key={release.id}>
                <ReleaseEntry
                  release={release}
                  canEdit={canEdit}
                  onEdit={() => setEditing(release)}
                  onDelete={() => setDeleting(release)}
                />
              </li>
            ))}
          </ol>
        </>
      ) : releases.isSuccess ? (
        <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center">
          <EmptyIcon icon={DOMAIN_ICONS.release} />
          <p className="font-semibold">No Releases logged</p>
          <p className="mx-auto mt-1 max-w-md text-pretty text-muted-foreground">
            {canEdit
              ? 'Log each deploy with its version and where it went, and the team can see what runs in Production at a glance.'
              : 'Editors log each deploy here.'}
          </p>
        </div>
      ) : null}

      <ReleaseDialog
        projectId={project.id}
        release={editing && editing !== 'new' ? editing : undefined}
        targets={running.map((release) => release.target)}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.version} (${deleting?.target})?`}
        description="The entry is removed from the Release log for everyone."
        confirmLabel="Delete Release"
        destructive
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync(deleting.id)
          toast('Release deleted')
        }}
      />
    </div>
  )
}

function ReleaseEntry({
  release,
  canEdit,
  onEdit,
  onDelete,
}: {
  release: Release
  canEdit: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const author = release.author ? release.author.display_name.trim() || release.author.email : null
  return (
    <article className="rounded-lg border border-border bg-card p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <h3 className="font-mono text-[14px] font-semibold">{release.version}</h3>
          <span className="rounded-full bg-muted px-2 py-0.5 text-small font-medium">{release.target}</span>
          <span className="text-small text-muted-foreground">
            <time dateTime={release.released_on}>{formatDay(release.released_on)}</time>
            {author ? ` · ${author}` : null}
          </span>
        </div>
        {canEdit ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${release.version}`} className="-my-1">
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onEdit}>
                <PencilIcon />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                <Trash2Icon />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </header>
      {release.notes.trim() ? <Markdown className="mt-2.5">{release.notes}</Markdown> : null}
    </article>
  )
}
