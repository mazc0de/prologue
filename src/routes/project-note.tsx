import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ChevronLeftIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Markdown } from '@/components/markdown'
import { MarkdownEditor } from '@/components/markdown-editor'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { FormError } from '@/auth/auth-layout'
import { useDeleteNote, useNote, useSaveNote, type Note } from '@/data/notes'
import { formatDateTime, timeAgo } from '@/lib/time'
import { useProjectContext } from '@/project/project-context'

/** `notes/:noteId`: one Note, read or edited in place. */
export function ProjectNoteRoute() {
  const { noteId = '' } = useParams()
  const { project } = useProjectContext()
  const note = useNote(noteId)

  if (note.isPending) return <div aria-busy="true" />
  if (note.isError) return <FormError error={note.error} />
  if (!note.data || note.data.project_id !== project.id) {
    return (
      <div>
        <BackLink />
        <p className="font-semibold">Note not found</p>
        <p className="mt-1 text-muted-foreground">It was deleted, or it belongs to another Project.</p>
      </div>
    )
  }
  // Keyed so opening another Note resets the edit state.
  return <NoteView key={note.data.id} note={note.data} />
}

function BackLink() {
  return (
    <Link
      to=".."
      relative="path"
      className="mb-3 inline-flex items-center gap-1 text-small font-medium text-muted-foreground hover:text-foreground lg:hidden"
    >
      <ChevronLeftIcon className="size-4" />
      All Notes
    </Link>
  )
}

function NoteView({ note }: { note: Note }) {
  const { project, canEdit } = useProjectContext()
  const location = useLocation()
  const navigate = useNavigate()
  const save = useSaveNote(project.id)
  const remove = useDeleteNote(project.id)
  const startInEdit = canEdit && (location.state as { edit?: boolean } | null)?.edit === true
  const [draft, setDraft] = useState<{ title: string; body: string } | null>(
    startInEdit ? { title: note.title, body: note.body } : null,
  )
  const [deleting, setDeleting] = useState(false)
  const editor = note.editor ? note.editor.display_name.trim() || note.editor.email : null

  if (draft) {
    const changed = draft.title !== note.title || draft.body !== note.body
    return (
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate(
            { note, ...draft },
            {
              onSuccess: () => {
                setDraft(null)
                toast.success('Note saved')
              },
            },
          )
        }}
      >
        <Field>
          <FieldLabel htmlFor="note-title">Title</FieldLabel>
          <Input
            id="note-title"
            required
            maxLength={200}
            value={draft.title}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            className="h-9"
          />
        </Field>
        <MarkdownEditor
          autoFocus
          label="Note, in Markdown"
          rows={18}
          maxLength={100000}
          value={draft.body}
          onChange={(body) => setDraft({ ...draft, body })}
        />
        <FormError error={save.error} />
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={save.isPending || !draft.title.trim() || !changed}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={save.isPending} onClick={() => setDraft(null)}>
            Cancel
          </Button>
        </div>
      </form>
    )
  }

  return (
    <article>
      <BackLink />
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-balance break-words">{note.title}</h2>
          <p className="mt-0.5 text-small text-muted-foreground">
            <time dateTime={note.updated_at} title={formatDateTime(note.updated_at)}>
              Edited {timeAgo(note.updated_at)}
            </time>
            {editor ? ` by ${editor}` : null}
          </p>
        </div>
        {canEdit ? (
          <div className="flex shrink-0 gap-1">
            <Button variant="outline" size="sm" onClick={() => setDraft({ title: note.title, body: note.body })}>
              <PencilIcon data-icon="inline-start" />
              Edit
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label={`More actions for ${note.title}`}>
                  <MoreHorizontalIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                  <Trash2Icon />
                  Delete Note
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : null}
      </header>
      {note.body.trim() ? (
        <Markdown>{note.body}</Markdown>
      ) : (
        <p className="text-muted-foreground">This Note is empty.</p>
      )}

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete “${note.title}”?`}
        description="The Note is deleted for everyone on this Project, with no undo."
        confirmLabel="Delete Note"
        destructive
        onConfirm={async () => {
          await remove.mutateAsync(note.id)
          toast('Note deleted')
          navigate('..', { relative: 'path', replace: true })
        }}
      />
    </article>
  )
}
