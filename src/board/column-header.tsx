import { useState } from 'react'
import { ArrowLeftIcon, ArrowRightIcon, CircleCheckIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { useDeleteColumn, useSetDoneColumn, useUpdateColumn, type BoardColumn } from '@/data/board'
import { positionBetween } from '@/lib/position'

type ColumnHeaderProps = {
  projectId: string
  column: BoardColumn
  columns: BoardColumn[]
  index: number
  count: number
  canEdit: boolean
}

export function ColumnHeader({ projectId, column, columns, index, count, canEdit }: ColumnHeaderProps) {
  const update = useUpdateColumn(projectId)
  const setDone = useSetDoneColumn(projectId)
  const remove = useDeleteColumn(projectId)
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(column.name)
  const [deleting, setDeleting] = useState(false)

  const onError = (error: Error) => toast.error(error.message)

  function move(direction: -1 | 1) {
    // Position between the two Columns on the far side of the neighbour.
    const target = index + direction
    const position =
      direction === -1
        ? positionBetween(columns[target - 1]?.position, columns[target].position)
        : positionBetween(columns[target].position, columns[target + 1]?.position)
    update.mutate({ columnId: column.id, changes: { position } }, { onError })
  }

  function rename() {
    const value = name.trim()
    setRenaming(false)
    if (!value || value === column.name) return setName(column.name)
    update.mutate({ columnId: column.id, changes: { name: value } }, { onError })
  }

  return (
    <div className="mb-2 flex min-h-8 items-center gap-2 px-1">
      {renaming ? (
        <Input
          autoFocus
          aria-label="Column name"
          maxLength={40}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={rename}
          onKeyDown={(event) => {
            if (event.key === 'Enter') rename()
            if (event.key === 'Escape') {
              setName(column.name)
              setRenaming(false)
            }
          }}
          className="h-8"
        />
      ) : (
        <h2 className="min-w-0 flex-1 truncate text-[13px] font-semibold">
          {column.name} <span className="font-normal text-muted-foreground tabular-nums">{count}</span>
        </h2>
      )}
      {column.is_done && !renaming ? (
        <span className="rounded-full bg-status-active-bg px-2 py-px text-[11px] font-medium text-status-active">Done Column</span>
      ) : null}
      {canEdit && !renaming ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-xs" aria-label={`Actions for the ${column.name} Column`}>
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onSelect={() => setRenaming(true)}>
              <PencilIcon />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem disabled={index === 0} onSelect={() => move(-1)}>
              <ArrowLeftIcon />
              Move left
            </DropdownMenuItem>
            <DropdownMenuItem disabled={index === columns.length - 1} onSelect={() => move(1)}>
              <ArrowRightIcon />
              Move right
            </DropdownMenuItem>
            {!column.is_done ? (
              <DropdownMenuItem onSelect={() => setDone.mutate(column.id, { onError })}>
                <CircleCheckIcon />
                Make it the Done Column
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              disabled={column.is_done}
              onSelect={() => (count ? toast.error('Move or delete its Tasks first.') : setDeleting(true))}
            >
              <Trash2Icon />
              Delete Column
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete the ${column.name} Column?`}
        description="It has no Tasks. You can add it again later."
        confirmLabel="Delete Column"
        destructive
        onConfirm={() => remove.mutateAsync(column.id)}
      />
    </div>
  )
}
