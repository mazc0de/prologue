import { useMemo, useState, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router'
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { PlusIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useBoard, useCreateColumn, useCreateTask, useLabels, useUpdateTask, type BoardColumn, type BoardTask, type Label } from '@/data/board'
import { positionAt, positionBetween } from '@/lib/position'
import { ColumnHeader } from '@/board/column-header'
import { TaskCard } from '@/board/task-card'

type Items = Record<string, string[]>

function groupTasks(columns: BoardColumn[], tasks: BoardTask[]): Items {
  const items: Items = Object.fromEntries(columns.map((column) => [column.id, []]))
  for (const task of tasks) items[task.column_id]?.push(task.id)
  return items
}

type BoardViewProps = {
  projectId: string
  canEdit: boolean
  /** Assignee names by user id. */
  people: Map<string, string>
}

/** The Board: Columns left to right; Editors drag Tasks between and within them. */
export function BoardView({ projectId, canEdit, people }: BoardViewProps) {
  const board = useBoard(projectId)
  const labelsQuery = useLabels(projectId)
  const updateTask = useUpdateTask(projectId)
  const [, setSearchParams] = useSearchParams()

  const columns = useMemo(() => board.data?.columns ?? [], [board.data])
  const tasks = useMemo(() => board.data?.tasks ?? [], [board.data])
  const taskById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks])
  const labels = useMemo(() => new Map((labelsQuery.data ?? []).map((label) => [label.id, label])), [labelsQuery.data])
  const serverItems = useMemo(() => groupTasks(columns, tasks), [columns, tasks])

  // While dragging, a local copy of the Board's order; null otherwise.
  const [dragItems, setDragItems] = useState<Items | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const items = dragItems ?? serverItems

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // Space picks up and drops; Enter is left to open the Task.
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  const openTask = (taskId: string) => setSearchParams({ task: taskId })

  function containerOf(id: string, current: Items): string | undefined {
    if (id in current) return id
    return Object.keys(current).find((columnId) => current[columnId].includes(id))
  }

  function onDragStart({ active }: DragStartEvent) {
    setActiveId(String(active.id))
    setDragItems(serverItems)
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return
    const activeKey = String(active.id)
    const overKey = String(over.id)
    setDragItems((previous) => {
      const current = previous ?? serverItems
      const from = containerOf(activeKey, current)
      const to = containerOf(overKey, current)
      if (!from || !to || from === to) return current
      const target = current[to].filter((id) => id !== activeKey)
      const overIndex = target.indexOf(overKey)
      target.splice(overIndex >= 0 ? overIndex : target.length, 0, activeKey)
      return { ...current, [from]: current[from].filter((id) => id !== activeKey), [to]: target }
    })
  }

  function finish() {
    setDragItems(null)
    setActiveId(null)
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const taskId = String(active.id)
    const task = taskById.get(taskId)
    const to = over ? containerOf(String(over.id), items) : undefined
    if (!task || !over || !to) return finish()

    let order = items[to]
    const from = order.indexOf(taskId)
    const target = String(over.id) in items ? order.length - 1 : order.indexOf(String(over.id))
    if (from >= 0 && target >= 0 && from !== target) order = arrayMove(order, from, target)
    const index = order.indexOf(taskId)

    const unchanged = task.column_id === to && serverItems[to].indexOf(taskId) === index
    if (!unchanged) {
      const neighbours = order.filter((id) => id !== taskId).map((id) => taskById.get(id)?.position ?? 0)
      updateTask.mutate(
        { taskId, changes: { column_id: to, position: positionAt(neighbours, index) } },
        { onError: (error) => toast.error(error.message) },
      )
    }
    finish()
  }

  if (board.isPending) {
    return (
      <div className="flex gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-64 w-72 shrink-0 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    )
  }

  const activeTask = activeId ? taskById.get(activeId) : undefined
  const doneColumnId = columns.find((column) => column.is_done)?.id

  const renderColumns = () =>
    columns.map((column, index) => (
      <ColumnView
        key={column.id}
        projectId={projectId}
        column={column}
        columns={columns}
        index={index}
        taskIds={items[column.id] ?? []}
        taskById={taskById}
        labels={labels}
        people={people}
        canEdit={canEdit}
        onOpen={openTask}
      />
    ))

  return (
    <div className="-mx-5 overflow-x-auto px-5 pb-4 sm:-mx-10 sm:px-10">
      <div className="flex items-start gap-3">
        {canEdit ? (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
            onDragCancel={finish}
          >
            {renderColumns()}
            <DragOverlay>
              {activeTask ? (
                <TaskCard
                  overlay
                  task={activeTask}
                  labels={labels}
                  assigneeName={activeTask.assignee_id ? (people.get(activeTask.assignee_id) ?? null) : null}
                  done={activeTask.column_id === doneColumnId}
                />
              ) : null}
            </DragOverlay>
          </DndContext>
        ) : (
          renderColumns()
        )}
        {canEdit ? <AddColumn projectId={projectId} columns={columns} /> : null}
      </div>
    </div>
  )
}

type ColumnViewProps = {
  projectId: string
  column: BoardColumn
  columns: BoardColumn[]
  index: number
  taskIds: string[]
  taskById: Map<string, BoardTask>
  labels: Map<string, Label>
  people: Map<string, string>
  canEdit: boolean
  onOpen: (taskId: string) => void
}

function ColumnView({ projectId, column, columns, index, taskIds, taskById, labels, people, canEdit, onOpen }: ColumnViewProps) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id, disabled: !canEdit })
  const columnTasks = taskIds.map((id) => taskById.get(id)).filter((task): task is BoardTask => Boolean(task))

  return (
    <section aria-label={column.name} className="flex w-72 shrink-0 flex-col rounded-lg bg-muted/60 p-2 dark:bg-muted/40">
      <ColumnHeader projectId={projectId} column={column} columns={columns} index={index} count={columnTasks.length} canEdit={canEdit} />
      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={`flex min-h-14 flex-col gap-2 rounded-md transition-colors ${isOver && !columnTasks.length ? 'bg-accent/60' : ''}`}
        >
          {columnTasks.map((task) => {
            const assigneeName = task.assignee_id ? (people.get(task.assignee_id) ?? null) : null
            return canEdit ? (
              <SortableTask key={task.id} task={task} labels={labels} assigneeName={assigneeName} done={column.is_done} onOpen={onOpen} />
            ) : (
              <TaskCard
                key={task.id}
                role="button"
                tabIndex={0}
                task={task}
                labels={labels}
                assigneeName={assigneeName}
                done={column.is_done}
                className="cursor-pointer"
                onClick={() => onOpen(task.id)}
                onKeyDown={(event) => event.key === 'Enter' && onOpen(task.id)}
              />
            )
          })}
        </div>
      </SortableContext>
      {canEdit ? <QuickAddTask projectId={projectId} columnId={column.id} lastPosition={columnTasks.at(-1)?.position} /> : null}
    </section>
  )
}

function SortableTask({
  task,
  labels,
  assigneeName,
  done,
  onOpen,
}: {
  task: BoardTask
  labels: Map<string, Label>
  assigneeName: string | null
  done: boolean
  onOpen: (taskId: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id })
  return (
    <TaskCard
      ref={setNodeRef}
      task={task}
      labels={labels}
      assigneeName={assigneeName}
      done={done}
      dragging={isDragging}
      className="cursor-grab touch-manipulation"
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-roledescription="Task. Press Enter to open, Space to move"
      onClick={() => onOpen(task.id)}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          onOpen(task.id)
          return
        }
        listeners?.onKeyDown?.(event)
      }}
    />
  )
}

function QuickAddTask({ projectId, columnId, lastPosition }: { projectId: string; columnId: string; lastPosition?: number }) {
  const create = useCreateTask(projectId)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')

  function submit() {
    const value = title.trim()
    if (!value) return
    create.mutate(
      { columnId, title: value, position: positionBetween(lastPosition, undefined) },
      { onError: (error) => toast.error(error.message) },
    )
    setTitle('')
  }

  if (!open) {
    return (
      <Button variant="ghost" size="sm" className="mt-1.5 justify-start text-muted-foreground" onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        Add Task
      </Button>
    )
  }
  return (
    <form
      className="mt-2"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <Input
        autoFocus
        aria-label="New Task title"
        placeholder="Task title, then Enter"
        maxLength={200}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setOpen(false)
            setTitle('')
          }
        }}
        onBlur={() => !title.trim() && setOpen(false)}
        className="h-9"
      />
    </form>
  )
}

function AddColumn({ projectId, columns }: { projectId: string; columns: BoardColumn[] }) {
  const create = useCreateColumn(projectId)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')

  function submit() {
    const value = name.trim()
    if (!value) return
    // New Columns go before the Done Column, so finished work stays last.
    const done = columns.find((column) => column.is_done)
    const working = columns.filter((column) => !column.is_done)
    const position = done
      ? positionBetween(working.at(-1)?.position, done.position)
      : positionBetween(columns.at(-1)?.position, undefined)
    create.mutate(
      { name: value, position },
      {
        onSuccess: () => {
          setName('')
          setOpen(false)
        },
        onError: (error) => toast.error(error.message),
      },
    )
  }

  if (!open) {
    return (
      <Button variant="outline" className="w-48 shrink-0 justify-start border-dashed" onClick={() => setOpen(true)}>
        <PlusIcon data-icon="inline-start" />
        Add Column
      </Button>
    )
  }
  return (
    <form
      className="w-72 shrink-0 rounded-lg bg-muted/60 p-2"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <Input
        autoFocus
        aria-label="New Column name"
        placeholder="Column name, then Enter"
        maxLength={40}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
        onBlur={() => !name.trim() && setOpen(false)}
        className="h-9"
      />
    </form>
  )
}
