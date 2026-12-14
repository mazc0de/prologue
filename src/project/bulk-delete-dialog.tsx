import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { FormError } from '@/auth/auth-layout'
import { dataError } from '@/data/errors'
import { projectKeys } from '@/data/projects'
import { supabase } from '@/lib/supabase'

type Target = { id: string; name: string }

/** Deletes several Projects after the phrase "delete N projects" is typed. Stops at the first failure. */
export function BulkDeleteDialog({
  workspaceId,
  projects,
  open,
  onOpenChange,
  onDeleted,
}: {
  workspaceId: string
  projects: Target[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: (count: number) => void
}) {
  const queryClient = useQueryClient()
  const [typed, setTyped] = useState('')
  const [done, setDone] = useState<number | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const pending = done !== null
  const noun = projects.length === 1 ? 'project' : 'projects'
  const phrase = `delete ${projects.length} ${noun}`

  async function remove() {
    setError(null)
    setDone(0)
    let count = 0
    try {
      for (const project of projects) {
        const { error: failed } = await supabase.rpc('delete_project', { p_project_id: project.id, p_confirm_name: project.name })
        if (failed) throw new Error(`${project.name}: ${dataError(failed).message}`)
        count += 1
        setDone(count)
      }
      onDeleted(count)
      close()
    } catch (caught) {
      setError(caught instanceof Error ? caught : new Error('Something went wrong. Try again.'))
      setDone(null)
    } finally {
      // The list refetches, so Projects already gone drop out of the selection and a retry covers the rest.
      await queryClient.invalidateQueries({ queryKey: projectKeys.list(workspaceId) })
    }
  }

  function close() {
    setTyped('')
    setError(null)
    setDone(null)
    onOpenChange(false)
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : !pending && close())}>
      <AlertDialogContent className="sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>
            Delete {projects.length} {projects.length === 1 ? 'Project' : 'Projects'}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Their Branches, Quick Links, Credentials, Envs, Releases, Notes and Boards are deleted for everyone, with no undo.
            Marking a Project Inactive keeps everything.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="max-h-48 overflow-y-auto rounded-md border border-border px-3 py-2 text-small">
          {projects.map((project) => (
            <li key={project.id} className="truncate py-0.5">
              {project.name}
            </li>
          ))}
        </ul>
        <Field>
          <FieldLabel htmlFor="bulk-delete-confirm">
            Type <span className="font-mono">{phrase}</span> to confirm
          </FieldLabel>
          <Input
            id="bulk-delete-confirm"
            autoComplete="off"
            spellCheck={false}
            placeholder={phrase}
            value={typed}
            disabled={pending}
            onChange={(event) => setTyped(event.target.value)}
            className="h-9 font-mono text-[13px] md:text-[13px]"
          />
        </Field>
        <FormError error={error} />
        <AlertDialogFooter>
          <Button variant="outline" onClick={close} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={pending || typed.trim().toLowerCase() !== phrase || !projects.length}
            onClick={() => void remove()}
          >
            {pending ? `Deleting… ${done} of ${projects.length}` : `Delete ${projects.length} ${projects.length === 1 ? 'Project' : 'Projects'}`}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
