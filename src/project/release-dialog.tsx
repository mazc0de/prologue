import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { MarkdownEditor } from '@/components/markdown-editor'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { FormError } from '@/auth/auth-layout'
import { todayIso } from '@/board/priority'
import { useSaveRelease, type Release } from '@/data/releases'

export function ReleaseDialog({
  projectId,
  release,
  targets,
  open,
  onOpenChange,
}: {
  projectId: string
  /** The Release to edit; absent when logging a new one. */
  release?: Release
  /** Targets used before, offered as suggestions. */
  targets: string[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{release ? `Edit ${release.version}` : 'Log Release'}</DialogTitle>
          <DialogDescription>Which version went where, and what changed.</DialogDescription>
        </DialogHeader>
        {open ? (
          <ReleaseForm projectId={projectId} release={release} targets={targets} onDone={() => onOpenChange(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function ReleaseForm({
  projectId,
  release,
  targets,
  onDone,
}: {
  projectId: string
  release?: Release
  targets: string[]
  onDone: () => void
}) {
  const save = useSaveRelease(projectId)
  const [version, setVersion] = useState(release?.version ?? '')
  const [target, setTarget] = useState(release?.target ?? targets[0] ?? '')
  const [releasedOn, setReleasedOn] = useState(release?.released_on ?? todayIso())
  const [notes, setNotes] = useState(release?.notes ?? '')
  const incomplete = !version.trim() || !target.trim() || !releasedOn

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate(
      { id: release?.id, version, target, released_on: releasedOn, notes },
      {
        onSuccess: () => {
          toast.success(release ? `Saved ${version.trim()}` : `Logged ${version.trim()} to ${target.trim()}`)
          onDone()
        },
      },
    )
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field>
            <FieldLabel htmlFor="release-version">Version</FieldLabel>
            <Input
              id="release-version"
              required
              autoFocus
              maxLength={60}
              spellCheck={false}
              autoComplete="off"
              placeholder="1.4.0"
              value={version}
              onChange={(event) => setVersion(event.target.value)}
              className="h-9 font-mono text-[13px] md:text-[13px]"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="release-target">Where</FieldLabel>
            <Input
              id="release-target"
              required
              maxLength={60}
              list="release-targets"
              autoComplete="off"
              placeholder="Production"
              value={target}
              onChange={(event) => setTarget(event.target.value)}
              className="h-9"
            />
            <datalist id="release-targets">
              {targets.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </Field>
          <Field>
            <FieldLabel htmlFor="release-date">Released on</FieldLabel>
            <Input
              id="release-date"
              type="date"
              required
              value={releasedOn}
              onChange={(event) => setReleasedOn(event.target.value)}
              className="h-9"
            />
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="release-notes">Notes</FieldLabel>
          <MarkdownEditor
            id="release-notes"
            label="Release notes, in Markdown"
            rows={8}
            value={notes}
            onChange={setNotes}
            placeholder={'- Fixed the refund rounding\n- New merchant onboarding screen'}
          />
        </Field>
        <FormError error={save.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending || incomplete}>
            {save.isPending ? 'Saving…' : release ? 'Save Release' : 'Log Release'}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}
