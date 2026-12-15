import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FieldGroup } from '@/components/ui/field'
import { FormError } from '@/auth/auth-layout'
import { useUpdateProject } from '@/data/projects'
import { ProjectFields } from '@/project/new-project-dialog'
import type { ProjectContext } from '@/project/project-context'

export function EditProjectDialog({
  project,
  open,
  onOpenChange,
}: {
  project: ProjectContext['project']
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Project details</DialogTitle>
        </DialogHeader>
        {/* Remounts on open, so the fields start from the saved values. */}
        {open ? <EditProjectForm project={project} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function EditProjectForm({ project, onDone }: { project: ProjectContext['project']; onDone: () => void }) {
  const update = useUpdateProject(project.id, project.workspace_id)
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description)
  const [repositoryUrl, setRepositoryUrl] = useState(project.repository_url ?? '')
  const [icon, setIcon] = useState(project.icon)

  function submit(event: FormEvent) {
    event.preventDefault()
    update.mutate(
      { name: name.trim(), description: description.trim(), repository_url: repositoryUrl.trim() || null, icon },
      {
        onSuccess: () => {
          toast.success('Project saved')
          onDone()
        },
      },
    )
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <ProjectFields
          name={name}
          description={description}
          repositoryUrl={repositoryUrl}
          icon={icon}
          onName={setName}
          onDescription={setDescription}
          onRepositoryUrl={setRepositoryUrl}
          onIcon={setIcon}
        />
        <FormError error={update.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone} disabled={update.isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={update.isPending || !name.trim()}>
            {update.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}
