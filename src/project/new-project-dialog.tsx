import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { FormError } from '@/auth/auth-layout'
import { useCreateProject } from '@/data/projects'
import { ProjectIconPicker } from '@/project/project-icon-picker'

export function NewProjectDialog({
  workspaceId,
  open,
  onOpenChange,
}: {
  workspaceId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const create = useCreateProject(workspaceId)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [repositoryUrl, setRepositoryUrl] = useState('')
  const [icon, setIcon] = useState<string | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    create.mutate(
      { name: name.trim(), description: description.trim(), repositoryUrl: repositoryUrl.trim(), icon },
      {
        onSuccess: (project) => {
          onOpenChange(false)
          setName('')
          setDescription('')
          setRepositoryUrl('')
          setIcon(null)
          navigate(`/w/${workspaceId}/p/${project.id}`)
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !create.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New Project</DialogTitle>
          <DialogDescription>
            You become an Editor. The Board starts with To Do, In Progress, Review and Done.
          </DialogDescription>
        </DialogHeader>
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
            <FormError error={create.error} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={create.isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={create.isPending || !name.trim()}>
                {create.isPending ? 'Creating…' : 'Create Project'}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ProjectFields(props: {
  name: string
  description: string
  repositoryUrl: string
  icon: string | null
  onName: (value: string) => void
  onDescription: (value: string) => void
  onRepositoryUrl: (value: string) => void
  onIcon: (value: string | null) => void
}) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="project-name">Name</FieldLabel>
        <Input
          id="project-name"
          required
          autoFocus
          maxLength={80}
          placeholder="Merchant Portal"
          value={props.name}
          onChange={(event) => props.onName(event.target.value)}
          className="h-9"
        />
      </Field>
      <Field>
        <FieldLabel id="project-icon-label">Icon</FieldLabel>
        <ProjectIconPicker value={props.icon} onChange={props.onIcon} />
      </Field>
      <Field>
        <FieldLabel htmlFor="project-description">
          Description <span className="font-normal text-muted-foreground">(optional)</span>
        </FieldLabel>
        <Textarea
          id="project-description"
          maxLength={500}
          rows={2}
          placeholder="What the software does, in a sentence."
          value={props.description}
          onChange={(event) => props.onDescription(event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="project-repository">
          Repository URL <span className="font-normal text-muted-foreground">(optional)</span>
        </FieldLabel>
        <Input
          id="project-repository"
          type="url"
          inputMode="url"
          spellCheck={false}
          placeholder="https://github.com/acme/merchant-portal"
          value={props.repositoryUrl}
          onChange={(event) => props.onRepositoryUrl(event.target.value)}
          className="h-9 font-mono text-[13px] md:text-[13px]"
        />
      </Field>
    </>
  )
}
