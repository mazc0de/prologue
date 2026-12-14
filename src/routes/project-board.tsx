import { useMemo, useState } from 'react'
import { TagIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormError } from '@/auth/auth-layout'
import { useBoard, useBoardRealtime } from '@/data/board'
import { useProjectMembers } from '@/data/projects'
import { BoardView } from '@/board/board-view'
import { LabelsDialog } from '@/board/labels-dialog'
import { TaskDialog } from '@/board/task-dialog'
import { useProjectContext } from '@/project/project-context'

export function ProjectBoardRoute() {
  const { project, canEdit } = useProjectContext()
  const board = useBoard(project.id)
  const members = useProjectMembers(project.id)
  const [labelsOpen, setLabelsOpen] = useState(false)
  useBoardRealtime(project.id)

  const people = useMemo(
    () => new Map((members.data ?? []).map((member) => [member.userId, member.displayName.trim() || member.email])),
    [members.data],
  )

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground">
          {canEdit ? 'Drag Tasks between Columns, or focus one and press Space to move it with the arrow keys.' : 'You can read this Board; Editors change it.'}
        </p>
        {canEdit ? (
          <Button variant="outline" size="sm" onClick={() => setLabelsOpen(true)}>
            <TagIcon data-icon="inline-start" />
            Labels
          </Button>
        ) : null}
      </div>
      {board.isError ? <FormError error={board.error} /> : null}
      <BoardView projectId={project.id} canEdit={canEdit} people={people} />
      <TaskDialog projectId={project.id} canEdit={canEdit} members={members.data ?? []} onManageLabels={() => setLabelsOpen(true)} />
      {canEdit ? <LabelsDialog projectId={project.id} open={labelsOpen} onOpenChange={setLabelsOpen} /> : null}
    </>
  )
}
