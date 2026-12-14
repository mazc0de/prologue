import { useState } from 'react'
import { NavLink, Outlet, useNavigate, useParams } from 'react-router'
import { PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { DOMAIN_ICONS } from '@/components/domain-icons'
import { EmptyIcon } from '@/components/empty-icon'
import { Button } from '@/components/ui/button'
import { FormError } from '@/auth/auth-layout'
import { useCreateNote, useNotes } from '@/data/notes'
import { timeAgo } from '@/lib/time'
import { FactDialog } from '@/project/fact-dialog'
import { useProjectContext } from '@/project/project-context'

/** Notes: the list beside the open Note. On narrow screens, one or the other. */
export function ProjectNotesRoute() {
  const context = useProjectContext()
  const { project, canEdit } = context
  const { noteId } = useParams()
  const navigate = useNavigate()
  const notes = useNotes(project.id)
  const create = useCreateNote(project.id)
  const [creating, setCreating] = useState(false)
  const list = notes.data ?? []

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className={cn('flex flex-col gap-3', noteId && 'max-lg:hidden')}>
        {canEdit ? (
          <Button variant="outline" className="self-start" onClick={() => setCreating(true)}>
            <PlusIcon data-icon="inline-start" />
            New Note
          </Button>
        ) : null}
        {notes.isError ? <FormError error={notes.error} /> : null}
        {list.length ? (
          <nav aria-label="Notes">
            <ul className="flex flex-col gap-0.5">
              {list.map((note) => (
                <li key={note.id}>
                  <NavLink
                    to={note.id}
                    className={({ isActive }) =>
                      cn(
                        'flex flex-col rounded-md px-2.5 py-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
                        isActive && 'bg-muted',
                      )
                    }
                  >
                    <span className="truncate font-medium">{note.title}</span>
                    <span className="text-small text-muted-foreground">Edited {timeAgo(note.updated_at)}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        ) : notes.isSuccess ? (
          <p className="text-small text-muted-foreground">No Notes yet.</p>
        ) : null}
      </aside>
      <div className={cn('min-w-0', !noteId && 'max-lg:hidden')}>
        <Outlet context={context} />
      </div>

      <FactDialog
        title="New Note"
        fields={[{ key: 'title', label: 'Title', required: true, placeholder: 'Deploy runbook', maxLength: 200 }]}
        initial={{}}
        saveLabel="Create Note"
        open={creating}
        onOpenChange={setCreating}
        onSave={async (values) => {
          const id = await create.mutateAsync(values.title ?? '')
          navigate(id, { state: { edit: true } })
        }}
      />
    </div>
  )
}

/** `notes` with no Note open. */
export function ProjectNotesIndexRoute() {
  const { project, canEdit } = useProjectContext()
  const notes = useNotes(project.id)
  if (!notes.isSuccess) return null
  return (
    <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center">
      {notes.data.length ? (
        <p className="text-muted-foreground">Pick a Note from the list.</p>
      ) : (
        <>
          <EmptyIcon icon={DOMAIN_ICONS.note} />
          <p className="font-semibold">No Notes yet</p>
          <p className="mx-auto mt-1 max-w-md text-pretty text-muted-foreground">
            {canEdit
              ? 'Keep what the team needs to remember: runbooks, decisions, how to set up a machine.'
              : 'Editors write Notes here: runbooks, decisions, setup steps.'}
          </p>
        </>
      )}
    </div>
  )
}
