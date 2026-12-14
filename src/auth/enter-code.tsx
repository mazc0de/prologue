import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'
import { callFunction } from '@/lib/functions'
import { useAuth } from '@/auth/auth-context'
import { AuthLayout, FormError } from '@/auth/auth-layout'
import { CodeInput } from '@/auth/code-input'
import { authErrorMessage } from '@/auth/messages'

/** Second sign-in step: the Authenticator Code, or a Recovery Code when the phone is lost. */
export function EnterCode() {
  const [mode, setMode] = useState<'authenticator' | 'recovery'>('authenticator')
  const { session, signOut, passwordRecovery } = useAuth()

  const footer = (
    <div className="flex flex-wrap gap-x-5 gap-y-2">
      <button
        type="button"
        className="font-medium text-primary underline-offset-4 hover:underline"
        onClick={() => setMode(mode === 'authenticator' ? 'recovery' : 'authenticator')}
      >
        {mode === 'authenticator' ? 'Lost your phone? Use a Recovery Code' : 'Use your authenticator app'}
      </button>
      <button type="button" className="font-medium text-primary underline-offset-4 hover:underline" onClick={() => void signOut()}>
        Sign out
      </button>
    </div>
  )

  return mode === 'authenticator' ? (
    <AuthLayout
      title="Enter your Authenticator Code"
      description={
        <>
          {passwordRecovery ? 'Before choosing a new password, open' : 'Open'} your authenticator app and enter the 6-digit
          code for Prologue
          {session?.user.email ? (
            <>
              {' '}
              (<span className="text-foreground">{session.user.email}</span>)
            </>
          ) : null}
          .
        </>
      }
      footer={footer}
    >
      <AuthenticatorCodeForm />
    </AuthLayout>
  ) : (
    <AuthLayout
      title="Use a Recovery Code"
      description="A Recovery Code removes your lost authenticator. You’ll link a new one next and get a fresh set of codes."
      footer={footer}
    >
      <RecoveryCodeForm />
    </AuthLayout>
  )
}

function AuthenticatorCodeForm() {
  const [code, setCode] = useState('')

  const verify = useMutation({
    mutationFn: async (value: string) => {
      const { data, error: listError } = await supabase.auth.mfa.listFactors()
      if (listError) throw authErrorMessage(listError)
      const factor = data.totp[0]
      if (!factor) throw new Error('No authenticator is linked to this account. Sign out and in again.')
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: value })
      if (error) throw authErrorMessage(error)
    },
    onError: () => setCode(''),
  })

  function change(value: string) {
    setCode(value)
    // Submit as soon as the sixth digit lands, as authenticator autofill expects.
    if (value.length === 6 && !verify.isPending) verify.mutate(value)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (code.length === 6) verify.mutate(code)
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="code">Authenticator Code</FieldLabel>
          <CodeInput id="code" autoFocus value={code} onChange={change} aria-invalid={verify.isError || undefined} />
        </Field>
        <FormError error={verify.error} />
        <Button type="submit" className="h-9" disabled={code.length !== 6 || verify.isPending}>
          {verify.isPending ? 'Checking…' : 'Continue'}
        </Button>
      </FieldGroup>
    </form>
  )
}

function RecoveryCodeForm() {
  const queryClient = useQueryClient()
  const [code, setCode] = useState('')

  const redeem = useMutation({
    mutationFn: async () => {
      await callFunction('redeem-recovery-code', { code: code.trim() })
      // The authenticator is gone server-side; refresh so the session's factor list says so.
      const { error } = await supabase.auth.refreshSession()
      if (error) throw authErrorMessage(error)
      await queryClient.invalidateQueries({ queryKey: ['auth'] })
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    redeem.mutate()
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="recovery-code">Recovery Code</FieldLabel>
          <Input
            id="recovery-code"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            placeholder="xxxxx-xxxxx"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            className="h-11 font-mono text-base md:text-base"
          />
          <FieldDescription className="text-small">Each code works once.</FieldDescription>
        </Field>
        <FormError error={redeem.error} />
        <Button type="submit" className="h-9" disabled={code.trim().length < 10 || redeem.isPending}>
          {redeem.isPending ? 'Checking…' : 'Use Recovery Code'}
        </Button>
      </FieldGroup>
    </form>
  )
}
