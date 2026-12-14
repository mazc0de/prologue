import { useState, type FormEvent } from 'react'
import { PlusIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { FormError } from '@/auth/auth-layout'
import { useSaveCredential, type Credential, type CredentialDraft } from '@/data/credentials'

type DraftField = CredentialDraft['fields'][number] & { key: string }

let nextKey = 0
const newKey = () => `new-${nextKey++}`

const STARTER_FIELDS: Omit<DraftField, 'key'>[] = [
  { name: 'Username', value: '', is_secret: false },
  { name: 'Password', value: '', is_secret: true },
]

export function CredentialDialog({
  projectId,
  credential,
  open,
  onOpenChange,
}: {
  projectId: string
  /** The Credential to edit; absent when creating one. */
  credential?: Credential
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{credential ? `Edit ${credential.label}` : 'New Credential'}</DialogTitle>
          <DialogDescription>A test account for the software this Project builds. Secret fields are hidden from Viewers.</DialogDescription>
        </DialogHeader>
        {open ? <CredentialForm projectId={projectId} credential={credential} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function CredentialForm({ projectId, credential, onDone }: { projectId: string; credential?: Credential; onDone: () => void }) {
  const save = useSaveCredential(projectId)
  const [label, setLabel] = useState(credential?.label ?? '')
  const [fields, setFields] = useState<DraftField[]>(
    credential
      ? credential.fields.map((field) => ({ ...field, key: field.id }))
      : STARTER_FIELDS.map((field) => ({ ...field, key: newKey() })),
  )

  const update = (key: string, changes: Partial<DraftField>) =>
    setFields(fields.map((field) => (field.key === key ? { ...field, ...changes } : field)))

  const incomplete = !label.trim() || fields.some((field) => !field.name.trim())

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate(
      {
        id: credential?.id,
        label,
        fields: fields.map(({ id, name, value, is_secret }) => ({ id, name, value, is_secret })),
      },
      {
        onSuccess: () => {
          toast.success(`Saved ${label.trim()}`)
          onDone()
        },
      },
    )
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="credential-label">Label</FieldLabel>
          <Input
            id="credential-label"
            required
            autoFocus
            maxLength={120}
            placeholder="Staging, Merchant A"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            className="h-9"
          />
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Fields</legend>
          <div className="hidden grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto_auto] gap-2 text-small text-muted-foreground sm:grid">
            <span>Name</span>
            <span>Value</span>
            <span>Secret</span>
            <span className="w-7" />
          </div>
          {fields.map((field, index) => (
            <div key={field.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto_auto] sm:items-center">
              <Input
                aria-label={`Field ${index + 1} name`}
                required
                maxLength={80}
                placeholder="Merchant Code"
                value={field.name}
                onChange={(event) => update(field.key, { name: event.target.value })}
                className="col-span-1 h-9"
              />
              <Input
                aria-label={`${field.name || `Field ${index + 1}`} value`}
                maxLength={2000}
                spellCheck={false}
                autoComplete="off"
                value={field.value}
                onChange={(event) => update(field.key, { value: event.target.value })}
                className="order-3 col-span-2 h-9 font-mono text-[13px] sm:order-none sm:col-span-1 md:text-[13px]"
              />
              <label className="order-4 flex items-center gap-2 text-small sm:order-none sm:justify-center">
                <Checkbox checked={field.is_secret} onCheckedChange={(checked) => update(field.key, { is_secret: checked === true })} />
                <span className="sm:sr-only">Secret</span>
              </label>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove ${field.name || `field ${index + 1}`}`}
                onClick={() => setFields(fields.filter((f) => f.key !== field.key))}
              >
                <XIcon />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="self-start text-primary"
            onClick={() => setFields([...fields, { key: newKey(), name: '', value: '', is_secret: false }])}
          >
            <PlusIcon data-icon="inline-start" />
            Add field
          </Button>
        </fieldset>
        <FormError error={save.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending || incomplete}>
            {save.isPending ? 'Saving…' : 'Save Credential'}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}
