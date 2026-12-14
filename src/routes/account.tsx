import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader, SectionHeading } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { recoveryCodeCountKey, useAuth, useRecoveryCodeCount } from '@/auth/auth-context'
import { FormError } from '@/auth/auth-layout'
import { CodeInput } from '@/auth/code-input'
import { RecoveryCodeList } from '@/auth/recovery-code-list'
import { useProfile, useUpdateProfile } from '@/data/profile'
import { callFunction } from '@/lib/functions'

export function AccountRoute() {
  const { session, signOut } = useAuth()
  const profile = useProfile()

  return (
    <div className="max-w-2xl">
      <PageHeader title="Your account" description={session?.user.email} />

      <SectionHeading>Name</SectionHeading>
      {profile.data ? <NameForm key={profile.data.display_name} current={profile.data.display_name} /> : null}

      <RecoveryCodesSection />

      <SectionHeading>Sign out</SectionHeading>
      <p className="mb-3 text-muted-foreground">Signs you out on this device only.</p>
      <Button variant="outline" onClick={() => void signOut()}>
        Sign out
      </Button>
    </div>
  )
}

function NameForm({ current }: { current: string }) {
  const update = useUpdateProfile()
  const [name, setName] = useState(current)
  const changed = name.trim() !== current && name.trim() !== ''

  function submit(event: FormEvent) {
    event.preventDefault()
    update.mutate({ display_name: name.trim() }, { onSuccess: () => toast.success('Name saved') })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <p className="text-muted-foreground">Shown to people in your Workspaces.</p>
      <div className="flex gap-2">
        <Input
          aria-label="Your name"
          autoComplete="name"
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="h-9 max-w-sm"
        />
        <Button type="submit" variant="outline" className="h-9" disabled={!changed || update.isPending}>
          {update.isPending ? 'Saving…' : 'Save'}
        </Button>
      </div>
      <FormError error={update.error} />
    </form>
  )
}

function RecoveryCodesSection() {
  const { session } = useAuth()
  const count = useRecoveryCodeCount(session?.user.id)
  const [open, setOpen] = useState(false)
  const left = count.data

  return (
    <>
      <SectionHeading>Recovery Codes</SectionHeading>
      <p className="mb-3 text-pretty text-muted-foreground">
        {left === undefined ? 'Each code lets you sign in and link a new authenticator if you lose your phone.' : (
          <>
            You have <span className="font-semibold text-foreground tabular-nums">{left}</span> unused{' '}
            {left === 1 ? 'code' : 'codes'}. Get a new set if you’ve lost them or used several; the old set stops working.
          </>
        )}
      </p>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Get new Recovery Codes
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">{open ? <ReplaceCodes onDone={() => setOpen(false)} /> : null}</DialogContent>
      </Dialog>
    </>
  )
}

function ReplaceCodes({ onDone }: { onDone: () => void }) {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState<string[] | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  async function submit(value: string) {
    if (pending || value.length !== 6) return
    setPending(true)
    setError(null)
    try {
      const result = await callFunction<{ codes: string[] }>('recovery-codes', { code: value })
      setCodes(result.codes)
      void queryClient.invalidateQueries({ queryKey: recoveryCodeCountKey(session?.user.id ?? '') })
    } catch (caught) {
      setCode('')
      setError(caught instanceof Error ? caught : new Error('Something went wrong. Try again.'))
    } finally {
      setPending(false)
    }
  }

  if (codes) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Your new Recovery Codes</DialogTitle>
          <DialogDescription>Save them now: this is the only time they’re shown. Your old codes no longer work.</DialogDescription>
        </DialogHeader>
        <RecoveryCodeList codes={codes} email={session?.user.email ?? ''} />
        <DialogFooter>
          <Button onClick={onDone}>I’ve saved them</Button>
        </DialogFooter>
      </>
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void submit(code)
      }}
    >
      <DialogHeader>
        <DialogTitle>Get new Recovery Codes</DialogTitle>
        <DialogDescription>Enter a fresh Authenticator Code. Your current codes stop working.</DialogDescription>
      </DialogHeader>
      <FieldGroup className="mt-4">
        <Field>
          <FieldLabel htmlFor="replace-code">Authenticator Code</FieldLabel>
          <CodeInput
            id="replace-code"
            autoFocus
            value={code}
            disabled={pending}
            onChange={(value) => {
              setCode(value)
              if (value.length === 6) void submit(value)
            }}
          />
        </Field>
        <FormError error={error} />
        <Button type="submit" disabled={pending || code.length !== 6}>
          {pending ? 'Checking…' : 'Get new codes'}
        </Button>
      </FieldGroup>
    </form>
  )
}
