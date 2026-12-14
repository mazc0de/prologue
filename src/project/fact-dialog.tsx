import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { FormError } from '@/auth/auth-layout'

export type FactField = {
  key: string
  label: string
  required?: boolean
  mono?: boolean
  type?: 'text' | 'url'
  placeholder?: string
  maxLength?: number
}

type FactDialogProps = {
  title: string
  fields: FactField[]
  initial: Record<string, string>
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (values: Record<string, string>) => Promise<unknown>
  saveLabel?: string
}

/** Add or edit a small record shown as a Fact (a Branch, a Quick Link). */
export function FactDialog({ open, onOpenChange, title, ...props }: FactDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {open ? <FactForm {...props} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function FactForm({
  fields,
  initial,
  onSave,
  onDone,
  saveLabel = 'Save',
}: Omit<FactDialogProps, 'open' | 'onOpenChange' | 'title'> & { onDone: () => void }) {
  const [values, setValues] = useState<Record<string, string>>(initial)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const missing = fields.some((field) => field.required && !values[field.key]?.trim())

  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await onSave(values)
      onDone()
    } catch (caught) {
      setError(caught instanceof Error ? caught : new Error('Something went wrong. Try again.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <FieldGroup>
        {fields.map((field, index) => (
          <Field key={field.key}>
            <FieldLabel htmlFor={`fact-${field.key}`}>
              {field.label}
              {field.required ? null : <span className="font-normal text-muted-foreground"> (optional)</span>}
            </FieldLabel>
            <Input
              id={`fact-${field.key}`}
              type={field.type === 'url' ? 'url' : 'text'}
              required={field.required}
              autoFocus={index === 0}
              spellCheck={field.mono ? false : undefined}
              autoComplete="off"
              placeholder={field.placeholder}
              maxLength={field.maxLength}
              value={values[field.key] ?? ''}
              onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}
              className={field.mono ? 'h-9 font-mono text-[13px] md:text-[13px]' : 'h-9'}
            />
          </Field>
        ))}
        <FormError error={error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending || missing}>
            {pending ? 'Saving…' : saveLabel}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}
