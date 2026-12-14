import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { FormError } from '@/auth/auth-layout'
import { LABEL_COLORS, useDeleteLabel, useLabels, useSaveLabel, type Label } from '@/data/board'

/** Create, rename, recolour and delete a Project's Labels. */
export function LabelsDialog({ projectId, open, onOpenChange }: { projectId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const labels = useLabels(projectId)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Labels</DialogTitle>
          <DialogDescription>Labels group Tasks on this Project’s Board, such as “bug” or “ui”.</DialogDescription>
        </DialogHeader>
        <NewLabel projectId={projectId} taken={(labels.data ?? []).length} />
        <ul className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
          {(labels.data ?? []).map((label) => (
            <LabelRow key={`${label.id}:${label.name}:${label.color}`} projectId={projectId} label={label} />
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Colour" className="flex gap-1">
      {LABEL_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={value === color}
          aria-label={color}
          onClick={() => onChange(color)}
          className={cn(
            'size-5 rounded-full outline-none ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-ring',
            value === color && 'ring-2 ring-foreground/60',
          )}
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  )
}

function NewLabel({ projectId, taken }: { projectId: string; taken: number }) {
  const save = useSaveLabel(projectId)
  const [name, setName] = useState('')
  const [color, setColor] = useState<string>(LABEL_COLORS[taken % LABEL_COLORS.length])

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate(
      { name, color },
      {
        onSuccess: () => {
          setName('')
          setColor(LABEL_COLORS[(taken + 1) % LABEL_COLORS.length])
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <div className="flex gap-2">
        <Input
          aria-label="New Label name"
          placeholder="New Label"
          maxLength={40}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="h-8"
        />
        <Button type="submit" size="sm" className="h-8" disabled={!name.trim() || save.isPending}>
          Create
        </Button>
      </div>
      <ColorPicker value={color} onChange={setColor} />
      <FormError error={save.error} />
    </form>
  )
}

function LabelRow({ projectId, label }: { projectId: string; label: Label }) {
  const save = useSaveLabel(projectId)
  const remove = useDeleteLabel(projectId)
  const [name, setName] = useState(label.name)
  const [color, setColor] = useState(label.color)
  const dirty = name.trim() !== label.name || color !== label.color

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <div className="flex gap-2">
        <Input aria-label="Label name" maxLength={40} value={name} onChange={(event) => setName(event.target.value)} className="h-8" />
        <Button
          size="sm"
          variant="outline"
          className="h-8"
          disabled={!dirty || !name.trim() || save.isPending}
          onClick={() =>
            save.mutate({ id: label.id, name, color }, { onSuccess: () => toast.success('Label saved'), onError: (e) => toast.error(e.message) })
          }
        >
          Save
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 text-destructive"
          disabled={remove.isPending}
          onClick={() => remove.mutate(label.id, { onSuccess: () => toast(`Deleted “${label.name}”`), onError: (e) => toast.error(e.message) })}
        >
          Delete
        </Button>
      </div>
      <ColorPicker value={color} onChange={setColor} />
    </li>
  )
}
