import { useState, type FormEvent } from 'react'
import { CopyIcon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { FormError } from '@/auth/auth-layout'
import { CodeInput } from '@/auth/code-input'
import { revealEnv, useInvalidateAccessLog, useSaveEnv, type EnvSummary } from '@/data/envs'
import { useCopy } from '@/hooks/use-copy'
import { copyWhenReady } from '@/lib/clipboard'

export type EnvDialogMode = 'reveal' | 'copy' | 'edit' | 'new'

type EnvDialogProps = {
  projectId: string
  workspaceId: string
  /** The Env to open; absent when creating one. */
  env?: EnvSummary
  mode: EnvDialogMode | null
  onClose: () => void
}

/**
 * Every way into an Env's contents. Reveal, Copy and Edit first ask for a fresh Authenticator Code
 * (ADR 0002); the contents live only in this dialog and are gone when it closes.
 */
export function EnvDialog({ mode, onClose, ...props }: EnvDialogProps) {
  return (
    <Dialog open={mode !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={cn(mode === 'reveal' || mode === 'edit' || mode === 'new' ? 'sm:max-w-2xl' : 'sm:max-w-sm')}>
        {mode ? <EnvDialogBody key={mode} mode={mode} onClose={onClose} {...props} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function EnvDialogBody({ projectId, workspaceId, env, mode, onClose }: EnvDialogProps & { mode: EnvDialogMode }) {
  const [content, setContent] = useState<string | null>(mode === 'new' ? '' : null)
  const [editing, setEditing] = useState(mode === 'edit' || mode === 'new')

  if (content === null && env) {
    return (
      <CodeStep
        env={env}
        mode={mode === 'copy' ? 'copy' : 'reveal'}
        workspaceId={workspaceId}
        onRevealed={setContent}
        onCopied={onClose}
      />
    )
  }

  if (editing) {
    return (
      <EnvEditor
        projectId={projectId}
        workspaceId={workspaceId}
        env={env}
        initialContent={content ?? ''}
        onCancel={mode === 'edit' || mode === 'new' ? onClose : () => setEditing(false)}
        onSaved={onClose}
      />
    )
  }

  return <EnvContents env={env!} content={content ?? ''} onEdit={() => setEditing(true)} />
}

function CodeStep({
  env,
  mode,
  workspaceId,
  onRevealed,
  onCopied,
}: {
  env: EnvSummary
  mode: 'reveal' | 'copy'
  workspaceId: string
  onRevealed: (content: string) => void
  onCopied: () => void
}) {
  const invalidateLog = useInvalidateAccessLog(workspaceId)
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  async function submit(value: string) {
    if (pending || value.length !== 6) return
    setPending(true)
    setError(null)
    const fetching = revealEnv(env.id, value, mode)
    try {
      if (mode === 'copy') {
        await copyWhenReady(fetching)
        toast.success(`Copied ${env.name}`, { description: `${env.variableCount} variables on your clipboard.` })
        void invalidateLog()
        onCopied()
      } else {
        onRevealed(await fetching)
        void invalidateLog()
      }
    } catch (caught) {
      setCode('')
      setError(caught instanceof Error ? caught : new Error('Something went wrong. Try again.'))
    } finally {
      setPending(false)
    }
  }

  function change(value: string) {
    setCode(value)
    if (value.length === 6) void submit(value)
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void submit(code)
  }

  return (
    <form onSubmit={onSubmit}>
      <DialogHeader>
        <DialogTitle>
          {mode === 'copy' ? 'Copy' : 'Open'} {env.name}
        </DialogTitle>
        <DialogDescription>
          Enter a fresh Authenticator Code. Each {mode === 'copy' ? 'copy' : 'reveal'} is recorded in the Env Access Log.
        </DialogDescription>
      </DialogHeader>
      <FieldGroup className="mt-4">
        <Field>
          <FieldLabel htmlFor="env-code">Authenticator Code</FieldLabel>
          <CodeInput id="env-code" autoFocus value={code} onChange={change} disabled={pending} aria-invalid={error ? true : undefined} />
        </Field>
        <FormError error={error} />
        <Button type="submit" disabled={pending || code.length !== 6}>
          {pending ? 'Checking…' : mode === 'copy' ? 'Copy Env' : 'Reveal Env'}
        </Button>
      </FieldGroup>
    </form>
  )
}

function isVariable(line: string) {
  const trimmed = line.trim()
  return trimmed !== '' && !trimmed.startsWith('#')
}

function EnvContents({ env, content, onEdit }: { env: EnvSummary; content: string; onEdit: () => void }) {
  const all = useCopy()
  const lines = content.split('\n')
  return (
    <>
      <DialogHeader>
        <DialogTitle>{env.name}</DialogTitle>
        <DialogDescription>Hidden again when you close this dialog.</DialogDescription>
      </DialogHeader>
      <div className="max-h-[60vh] overflow-auto rounded-lg border border-border bg-muted/40 py-1.5">
        {content.trim() === '' ? (
          <p className="px-3 py-2 text-muted-foreground">This Env is empty.</p>
        ) : (
          <ol className="font-mono text-[13px]">
            {lines.map((line, index) => (
              <EnvLine key={index} line={line} copyable={isVariable(line)} />
            ))}
          </ol>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onEdit}>
          Edit
        </Button>
        <Button onClick={() => void all.copy(content)} className={all.copied ? 'bg-success hover:bg-success' : undefined}>
          <span aria-live="polite">{all.copied ? 'Copied' : 'Copy all'}</span>
        </Button>
      </DialogFooter>
    </>
  )
}

function EnvLine({ line, copyable }: { line: string; copyable: boolean }) {
  const { copied, copy } = useCopy()
  return (
    <li className="group flex min-h-7 items-center gap-2 px-3 hover:bg-muted">
      <span className={cn('min-w-0 flex-1 break-all whitespace-pre-wrap', !copyable && 'text-muted-foreground')}>{line || ' '}</span>
      {copyable ? (
        <button
          type="button"
          onClick={() => void copy(line)}
          aria-label={`Copy line ${line.split('=')[0]}`}
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-sans text-small font-medium text-primary opacity-0 outline-none group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring',
            copied && 'text-success opacity-100',
          )}
        >
          {copied ? 'Copied' : <CopyIcon className="size-3.5" />}
        </button>
      ) : null}
    </li>
  )
}

function EnvEditor({
  projectId,
  workspaceId,
  env,
  initialContent,
  onCancel,
  onSaved,
}: {
  projectId: string
  workspaceId: string
  env?: EnvSummary
  initialContent: string
  onCancel: () => void
  onSaved: () => void
}) {
  const save = useSaveEnv(projectId, workspaceId)
  const [name, setName] = useState(env?.name ?? '')
  const [content, setContent] = useState(initialContent)

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate(
      { envId: env?.id, name, content },
      {
        onSuccess: (result) => {
          toast.success(`Saved ${name.trim()}`, { description: `${result.variableCount} variables, encrypted.` })
          onSaved()
        },
      },
    )
  }

  return (
    <form onSubmit={submit}>
      <DialogHeader>
        <DialogTitle>{env ? `Edit ${env.name}` : 'New Env'}</DialogTitle>
        <DialogDescription>Stored encrypted. Only Editors can open it, with an Authenticator Code each time.</DialogDescription>
      </DialogHeader>
      <FieldGroup className="mt-4">
        <Field>
          <FieldLabel htmlFor="env-name">Name</FieldLabel>
          <Input
            id="env-name"
            required
            maxLength={80}
            autoFocus={!env}
            placeholder="Production"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="h-9"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="env-content">Contents</FieldLabel>
          <Textarea
            id="env-content"
            autoFocus={Boolean(env)}
            spellCheck={false}
            autoComplete="off"
            rows={14}
            placeholder={'DATABASE_URL=postgres://…\nAPI_KEY=…'}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            className="max-h-[50vh] font-mono text-[13px] md:text-[13px]"
          />
          <FieldDescription className="text-small">Paste the whole .env file. Comments and blank lines are kept.</FieldDescription>
        </Field>
        <FormError error={save.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending || !name.trim()}>
            {save.isPending ? 'Encrypting…' : 'Save Env'}
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}
