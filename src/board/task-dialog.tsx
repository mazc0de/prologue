import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { cn } from 'cn'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Markdown } from '@/components/markdown'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  useBoard,
  useDeleteTask,
  useLabels,
  useSetTaskLabels,
  useUpdateTask,
  type BoardTask,
  type TaskChanges,
  type TaskPriority,
} from '@/data/board'
import type { ProjectMember } from '@/data/projects'
import { formatDate } from '@/lib/time'
import { PRIORITIES } from '@/board/priority'
import { DueDate, LabelChip, PriorityMark } from '@/board/task-meta'

const NO_ASSIGNEE = 'none'

/** The open Task (`?task=<id>`), editable in place by Editors; every field saves on change. */
export function TaskDialog({
  projectId,
  canEdit,
  members,
  onManageLabels,
}: {
  projectId: string
  canEdit: boolean
  members: ProjectMember[]
  onManageLabels: () => void
}) {
  const [params, setParams] = useSearchParams()
  const taskId = params.get('task')
  const board = useBoard(projectId)
  const task = board.data?.tasks.find((t) => t.id === taskId)
  const close = () => setParams({}, { replace: true })

  return (
    <Dialog open={Boolean(taskId && task)} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        {task ? (
          <TaskBody
            key={task.id}
            projectId={projectId}
            task={task}
            canEdit={canEdit}
            members={members}
            onManageLabels={onManageLabels}
            onDeleted={close}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function TaskBody({
  projectId,
  task,
  canEdit,
  members,
  onManageLabels,
  onDeleted,
}: {
  projectId: string
  task: BoardTask
  canEdit: boolean
  members: ProjectMember[]
  onManageLabels: () => void
  onDeleted: () => void
}) {
  const board = useBoard(projectId)
  const labels = useLabels(projectId).data ?? []
  const update = useUpdateTask(projectId)
  const setLabels = useSetTaskLabels(projectId)
  const remove = useDeleteTask(projectId)
  const [title, setTitle] = useState(task.title)
  const [deleting, setDeleting] = useState(false)

  const columns = board.data?.columns ?? []
  const column = columns.find((c) => c.id === task.column_id)
  const assignee = members.find((m) => m.userId === task.assignee_id)
  const assigneeName = assignee ? assignee.displayName.trim() || assignee.email : null
  const taskLabels = labels.filter((label) => task.labelIds.includes(label.id))

  const save = (changes: TaskChanges) =>
    update.mutate({ taskId: task.id, changes }, { onError: (error) => toast.error(error.message) })

  function saveTitle() {
    const value = title.trim()
    if (!value) return setTitle(task.title)
    if (value !== task.title) save({ title: value })
  }

  function moveTo(columnId: string) {
    if (columnId === task.column_id) return
    // Goes to the bottom of the new Column.
    const last = board.data?.tasks.filter((t) => t.column_id === columnId).at(-1)
    save({ column_id: columnId, position: (last?.position ?? 0) + 1024 })
  }

  function toggleLabel(labelId: string, on: boolean) {
    setLabels.mutate(
      { taskId: task.id, add: on ? [labelId] : [], remove: on ? [] : [labelId] },
      { onError: (error) => toast.error(error.message) },
    )
  }

  return (
    <>
      <DialogDescription className="sr-only">Task details</DialogDescription>
      {canEdit ? (
        <DialogTitle asChild>
          <Input
            aria-label="Task title"
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={saveTitle}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
            className="h-auto border-transparent bg-transparent px-1.5 py-1 text-[1.25rem] font-bold shadow-none hover:border-input focus-visible:border-ring md:text-[1.25rem] dark:bg-transparent"
          />
        </DialogTitle>
      ) : (
        <DialogTitle className="pr-8 text-[1.25rem] font-bold">{task.title}</DialogTitle>
      )}

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_14rem]">
        <Description projectId={projectId} task={task} canEdit={canEdit} />

        <dl className="flex flex-col gap-4 text-small">
          <Detail label="Column">
            {canEdit ? (
              <Select value={task.column_id} onValueChange={moveTo}>
                <SelectTrigger aria-label="Column" size="sm" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {columns.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              column?.name
            )}
          </Detail>

          <Detail label="Assignee">
            {canEdit ? (
              <Select
                value={task.assignee_id ?? NO_ASSIGNEE}
                onValueChange={(value) => save({ assignee_id: value === NO_ASSIGNEE ? null : value })}
              >
                <SelectTrigger aria-label="Assignee" size="sm" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_ASSIGNEE}>No Assignee</SelectItem>
                  {members.map((member) => (
                    <SelectItem key={member.userId} value={member.userId}>
                      {member.displayName.trim() || member.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              (assigneeName ?? <span className="text-muted-foreground">No Assignee</span>)
            )}
          </Detail>

          <Detail label="Priority">
            {canEdit ? (
              <Select value={task.priority} onValueChange={(value) => save({ priority: value as TaskPriority })}>
                <SelectTrigger aria-label="Priority" size="sm" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((priority) => (
                    <SelectItem key={priority} value={priority}>
                      <PriorityMark priority={priority} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <PriorityMark priority={task.priority} />
            )}
          </Detail>

          <Detail label="Labels">
            <div className="flex flex-wrap gap-1">
              {taskLabels.map((label) => (
                <LabelChip key={label.id} label={label} />
              ))}
              {!taskLabels.length && !canEdit ? <span className="text-muted-foreground">None</span> : null}
              {canEdit ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="xs" className="text-primary">
                      {taskLabels.length ? 'Change' : 'Add Labels'}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-56">
                    {labels.map((label) => (
                      <DropdownMenuCheckboxItem
                        key={label.id}
                        checked={task.labelIds.includes(label.id)}
                        onCheckedChange={(on) => toggleLabel(label.id, on === true)}
                        onSelect={(event) => event.preventDefault()}
                      >
                        <LabelChip label={label} className="border-none px-0" />
                      </DropdownMenuCheckboxItem>
                    ))}
                    {labels.length ? <DropdownMenuSeparator /> : null}
                    <DropdownMenuItem onSelect={onManageLabels}>{labels.length ? 'Manage Labels…' : 'Create a Label…'}</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
          </Detail>

          <Detail label="Due date">
            {canEdit ? (
              <div className="flex items-center gap-1">
                <Input
                  type="date"
                  aria-label="Due date"
                  value={task.due_date ?? ''}
                  onChange={(event) => save({ due_date: event.target.value || null })}
                  className="h-7 text-small md:text-small"
                />
              </div>
            ) : task.due_date ? (
              <DueDate date={task.due_date} done={Boolean(column?.is_done)} />
            ) : (
              <span className="text-muted-foreground">None</span>
            )}
          </Detail>

          <p className="text-muted-foreground">Created {formatDate(task.created_at)}</p>
          {canEdit ? (
            <Button variant="destructive" size="sm" className="self-start" onClick={() => setDeleting(true)}>
              Delete Task
            </Button>
          ) : null}
        </dl>
      </div>

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete this Task?"
        description={`“${task.title}” is deleted for everyone, with no undo.`}
        confirmLabel="Delete Task"
        destructive
        onConfirm={async () => {
          onDeleted()
          await remove.mutateAsync(task.id)
          toast('Task deleted')
        }}
      />
    </>
  )
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-body">{children}</dd>
    </div>
  )
}

function Description({ projectId, task, canEdit }: { projectId: string; task: BoardTask; canEdit: boolean }) {
  const update = useUpdateTask(projectId)
  const [draft, setDraft] = useState<string | null>(null)
  const [preview, setPreview] = useState(false)

  if (draft === null) {
    return (
      <section aria-label="Description" className="min-w-0">
        {task.description.trim() ? (
          <Markdown>{task.description}</Markdown>
        ) : (
          <p className="text-muted-foreground">No description.</p>
        )}
        {canEdit ? (
          <Button variant="outline" size="sm" className="mt-3" onClick={() => setDraft(task.description)}>
            {task.description.trim() ? 'Edit description' : 'Add a description'}
          </Button>
        ) : null}
      </section>
    )
  }

  return (
    <section aria-label="Description" className="flex min-w-0 flex-col gap-2">
      <div role="tablist" aria-label="Description mode" className="flex gap-1 text-small">
        {(['Write', 'Preview'] as const).map((mode) => (
          <button
            key={mode}
            role="tab"
            type="button"
            aria-selected={(mode === 'Preview') === preview}
            onClick={() => setPreview(mode === 'Preview')}
            className={cn(
              'rounded-md px-2 py-1 font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring',
              (mode === 'Preview') === preview && 'bg-muted text-foreground',
            )}
          >
            {mode}
          </button>
        ))}
      </div>
      {preview ? (
        <div className="min-h-40 rounded-lg border border-border p-3">
          {draft.trim() ? <Markdown>{draft}</Markdown> : <p className="text-muted-foreground">Nothing to preview.</p>}
        </div>
      ) : (
        <Textarea
          autoFocus
          aria-label="Description, in Markdown"
          rows={10}
          maxLength={20000}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Markdown: **bold**, - lists, `code`, [links](https://…)"
          className="min-h-40 font-mono text-[13px] md:text-[13px]"
        />
      )}
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={update.isPending}
          onClick={() =>
            update.mutate(
              { taskId: task.id, changes: { description: draft } },
              { onSuccess: () => setDraft(null), onError: (error) => toast.error(error.message) },
            )
          }
        >
          {update.isPending ? 'Saving…' : 'Save'}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setDraft(null)} disabled={update.isPending}>
          Cancel
        </Button>
      </div>
    </section>
  )
}
