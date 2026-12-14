import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { FormError } from '@/auth/auth-layout'
import { useProfile, useUpdateProfile } from '@/data/profile'
import { useCreateWorkspace } from '@/data/workspaces'

/** Creates a Workspace (the user becomes its Owner); asks for the user's name if it isn't set yet. */
export function CreateWorkspaceForm() {
  const navigate = useNavigate()
  const profile = useProfile()
  const updateProfile = useUpdateProfile()
  const createWorkspace = useCreateWorkspace()
  const [workspaceName, setWorkspaceName] = useState('')
  const [displayName, setDisplayName] = useState('')

  const askName = profile.data !== undefined && profile.data.display_name.trim() === ''
  const pending = createWorkspace.isPending || updateProfile.isPending
  const error = updateProfile.error ?? createWorkspace.error

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (askName && displayName.trim()) await updateProfile.mutateAsync({ display_name: displayName.trim() })
    const workspace = await createWorkspace.mutateAsync(workspaceName.trim())
    navigate(`/w/${workspace.id}`)
  }

  return (
    <form onSubmit={(event) => void submit(event).catch(() => undefined)}>
      <FieldGroup>
        {askName ? (
          <Field>
            <FieldLabel htmlFor="display-name">Your name</FieldLabel>
            <Input
              id="display-name"
              autoComplete="name"
              required
              maxLength={80}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className="h-9"
            />
            <FieldDescription className="text-small">Shown to people in your Workspaces.</FieldDescription>
          </Field>
        ) : null}
        <Field>
          <FieldLabel htmlFor="workspace-name">Workspace name</FieldLabel>
          <Input
            id="workspace-name"
            autoComplete="organization"
            required
            maxLength={80}
            autoFocus={!askName}
            placeholder="Acme Labs"
            value={workspaceName}
            onChange={(event) => setWorkspaceName(event.target.value)}
            className="h-9"
          />
          <FieldDescription className="text-small">A company, a client, or just you. You can rename it later.</FieldDescription>
        </Field>
        <FormError error={error} />
        <Button type="submit" className="h-9" disabled={pending || !workspaceName.trim() || (askName && !displayName.trim())}>
          {pending ? 'Creating…' : 'Create Workspace'}
        </Button>
      </FieldGroup>
    </form>
  )
}
