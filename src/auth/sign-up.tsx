import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'
import { AuthLayout, FormError } from '@/auth/auth-layout'
import { authErrorMessage, passwordProblem } from '@/auth/messages'

export function SignUp() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)

  const signUp = useMutation({
    mutationFn: async () => {
      const problem = passwordProblem(password)
      if (problem) throw new Error(problem)
      const address = email.trim()
      const { error } = await supabase.auth.signUp({
        email: address,
        password,
        options: { emailRedirectTo: window.location.origin },
      })
      if (error) throw authErrorMessage(error)
      return address
    },
    onSuccess: setSentTo,
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    signUp.mutate()
  }

  if (sentTo) {
    return (
      <AuthLayout
        title="Check your inbox"
        description={
          <>
            We sent a confirmation link to <span className="font-medium text-foreground">{sentTo}</span>. Open it to
            continue: next you’ll link an authenticator app.
          </>
        }
        footer={
          <Link to="/sign-in" className="font-medium text-primary underline-offset-4 hover:underline">
            Back to sign in
          </Link>
        }
      >
        <ResendConfirmation email={sentTo} />
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Create your Prologue account"
      footer={
        <>
          Already have an account?{' '}
          <Link to="/sign-in" className="font-medium text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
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
          <Field>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-9"
            />
            <FieldDescription className="text-small">At least 8 characters, with letters and digits.</FieldDescription>
          </Field>
          <FormError error={signUp.error} />
          <Button type="submit" className="h-9" disabled={signUp.isPending}>
            {signUp.isPending ? 'Creating account…' : 'Create account'}
          </Button>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}

export function ResendConfirmation({ email }: { email: string }) {
  const resend = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: window.location.origin },
      })
      if (error) throw authErrorMessage(error)
    },
  })

  return (
    <div className="flex flex-col items-start gap-2">
      <Button type="button" variant="outline" disabled={resend.isPending || resend.isSuccess} onClick={() => resend.mutate()}>
        {resend.isSuccess ? 'Email sent' : resend.isPending ? 'Sending…' : 'Resend confirmation email'}
      </Button>
      <FormError error={resend.error} />
    </div>
  )
}
