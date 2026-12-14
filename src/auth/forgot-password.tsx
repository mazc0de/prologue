import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'
import { AuthLayout, FormError } from '@/auth/auth-layout'
import { useAuth } from '@/auth/auth-context'
import { authErrorMessage, passwordProblem } from '@/auth/messages'

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)

  const send = useMutation({
    mutationFn: async () => {
      const address = email.trim()
      const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: window.location.origin })
      if (error) throw authErrorMessage(error)
      return address
    },
    onSuccess: setSentTo,
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    send.mutate()
  }

  const backToSignIn = (
    <Link to="/sign-in" className="font-medium text-primary underline-offset-4 hover:underline">
      Back to sign in
    </Link>
  )

  if (sentTo) {
    return (
      <AuthLayout
        title="Check your inbox"
        description={
          <>
            If <span className="font-medium text-foreground">{sentTo}</span> has a Prologue account, we sent it a link to
            set a new password. You’ll enter your Authenticator Code before choosing it.
          </>
        }
        footer={backToSignIn}
      >
        <Button variant="outline" onClick={() => setSentTo(null)}>
          Use another email
        </Button>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Reset your password"
      description="We’ll email you a link to choose a new one."
      footer={backToSignIn}
    >
      <form onSubmit={submit}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              required
              autoFocus
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-9"
            />
          </Field>
          <FormError error={send.error} />
          <Button type="submit" className="h-9" disabled={send.isPending || !email.trim()}>
            {send.isPending ? 'Sending…' : 'Send reset link'}
          </Button>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}

export function SetNewPassword() {
  const { finishPasswordRecovery, signOut } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const save = useMutation({
    mutationFn: async () => {
      const problem = passwordProblem(password)
      if (problem) throw new Error(problem)
      if (password !== confirm) throw new Error('The two passwords don’t match.')
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw authErrorMessage(error)
    },
    onSuccess: finishPasswordRecovery,
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <AuthLayout
      title="Choose a new password"
      footer={
        <button type="button" className="font-medium text-primary underline-offset-4 hover:underline" onClick={() => void signOut()}>
          Sign out
        </button>
      }
    >
      <form onSubmit={submit}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="new-password">New password</FieldLabel>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              required
              autoFocus
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-9"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="confirm-password">Type it again</FieldLabel>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              className="h-9"
            />
          </Field>
          <p className="text-small text-muted-foreground">At least 8 characters, with letters and digits.</p>
          <FormError error={save.error} />
          <Button type="submit" className="h-9" disabled={save.isPending || !password || !confirm}>
            {save.isPending ? 'Saving…' : 'Save password'}
          </Button>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}
