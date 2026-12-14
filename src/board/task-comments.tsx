import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { MoreHorizontalIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Markdown } from '@/components/markdown'
import { PersonAvatar } from '@/components/person-avatar'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Textarea } from '@/components/ui/textarea'
import { FormError } from '@/auth/auth-layout'
import { useAuth } from '@/auth/auth-context'
import { useAddComment, useDeleteComment, useEditComment, useTaskComments, type TaskComment } from '@/data/comments'
import { formatDateTime, timeAgo } from '@/lib/time'
import { useProjectContext } from '@/project/project-context'

const MAX_COMMENT = 5000

/** Comments under a Task. Editors comment; authors edit and delete their own; Workspace admins delete any. */
export function TaskComments({
  projectId,
  taskId,
  canEdit,
}: {
  projectId: string
  taskId: string
  canEdit: boolean
}) {
  const { isWorkspaceAdmin } = useProjectContext()
  const userId = useAuth().session?.user.id
  const comments = useTaskComments(projectId, taskId)
  const remove = useDeleteComment(projectId, taskId)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<TaskComment | null>(null)
  const list = comments.data ?? []

  return (
    <section aria-labelledby="task-comments-heading" className="flex flex-col gap-3 border-t border-border pt-5">
      <h3 id="task-comments-heading" className="text-section text-muted-foreground">
        Comments{list.length ? <span className="tabular-nums"> · {list.length}</span> : null}
      </h3>
      {comments.isError ? <FormError error={comments.error} /> : null}
      {list.length ? (
        <ol className="flex flex-col gap-4">
          {list.map((comment) => {
            const mine = comment.author_id === userId
            return (
              <li key={comment.id}>
                {editingId === comment.id ? (
                  <EditComment projectId={projectId} taskId={taskId} comment={comment} onDone={() => setEditingId(null)} />
                ) : (
                  <CommentView
                    comment={comment}
                    canChange={mine && canEdit}
                    canDelete={(mine && canEdit) || isWorkspaceAdmin}
                    onEdit={() => setEditingId(comment.id)}
                    onDelete={() => setDeleting(comment)}
                  />
                )}
              </li>
            )
          })}
        </ol>
      ) : comments.isSuccess && !canEdit ? (
        <p className="text-muted-foreground">No comments.</p>
      ) : null}
      {canEdit ? <NewComment projectId={projectId} taskId={taskId} /> : null}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this comment?"
        description="It’s removed for everyone on this Project, with no undo."
        confirmLabel="Delete comment"
        destructive
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync(deleting.id)
          toast('Comment deleted')
        }}
      />
    </section>
  )
}

function authorName(comment: TaskComment) {
  if (!comment.author) return 'Former member'
  return comment.author.display_name.trim() || comment.author.email
}

function CommentView({
  comment,
  canChange,
  canDelete,
  onEdit,
  onDelete,
}: {
  comment: TaskComment
  canChange: boolean
  canDelete: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const name = authorName(comment)
  // updated_at is touched on every save; a second of slack covers the insert itself.
  const edited = Date.parse(comment.updated_at) - Date.parse(comment.created_at) > 1000
  return (
    <article className="flex gap-3">
      <PersonAvatar name={name} className="size-7 shrink-0 text-[11px]" />
      <div className="min-w-0 flex-1">
        <header className="flex items-center gap-2">
          <span className="min-w-0 truncate font-medium">{name}</span>
          <time dateTime={comment.created_at} title={formatDateTime(comment.created_at)} className="shrink-0 text-small text-muted-foreground">
            {timeAgo(comment.created_at)}
            {edited ? ' · edited' : null}
          </time>
          {canDelete ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={`Actions for ${name}’s comment`} className="ml-auto text-muted-foreground">
                  <MoreHorizontalIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canChange ? <DropdownMenuItem onSelect={onEdit}>
                    <PencilIcon />
                    Edit
                  </DropdownMenuItem> : null}
                <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                  <Trash2Icon />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </header>
        <Markdown className="mt-0.5">{comment.body}</Markdown>
      </div>
    </article>
  )
}

/** Cmd+Enter (Ctrl+Enter) submits, like most comment boxes. */
function submitOnModEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }
}

function NewComment({ projectId, taskId }: { projectId: string; taskId: string }) {
  const add = useAddComment(projectId, taskId)
  const [body, setBody] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!body.trim() || add.isPending) return
    add.mutate(body, { onSuccess: () => setBody('') })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <Textarea
        aria-label="New comment, in Markdown"
        placeholder="Write a comment…"
        rows={2}
        maxLength={MAX_COMMENT}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={submitOnModEnter}
        className="min-h-16"
      />
      <FormError error={add.error} />
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={!body.trim() || add.isPending}>
          {add.isPending ? 'Posting…' : 'Comment'}
        </Button>
        <span className="text-small text-muted-foreground">Markdown works. ⌘/Ctrl + Enter to post.</span>
      </div>
    </form>
  )
}

function EditComment({
  projectId,
  taskId,
  comment,
  onDone,
}: {
  projectId: string
  taskId: string
  comment: TaskComment
  onDone: () => void
}) {
  const edit = useEditComment(projectId, taskId)
  const [body, setBody] = useState(comment.body)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!body.trim() || edit.isPending) return
    if (body.trim() === comment.body) return onDone()
    edit.mutate({ id: comment.id, body }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <Textarea
        autoFocus
        aria-label="Edit comment, in Markdown"
        rows={3}
        maxLength={MAX_COMMENT}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        onKeyDown={submitOnModEnter}
      />
      <FormError error={edit.error} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={!body.trim() || edit.isPending}>
          {edit.isPending ? 'Saving…' : 'Save'}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onDone} disabled={edit.isPending}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
