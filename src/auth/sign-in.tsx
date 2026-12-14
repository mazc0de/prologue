import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { authStorage, supabase } from '@/lib/supabase'
import { REMEMBER_DAYS } from '@/lib/auth-storage'
import { AuthLayout, FormError } from '@/auth/auth-layout'
import { authErrorMessage } from '@/auth/messages'
import { ResendConfirmation } from '@/auth/sign-up'

export function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)

  const signIn = useMutation({
    mutationFn: async () => {
      authStorage.setRemember(remember)
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) throw Object.assign(authErrorMessage(error), { code: error.code })
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    signIn.mutate()
  }

  const unconfirmed = (signIn.error as { code?: string } | null)?.code === 'email_not_confirmed'

  return (
    <AuthLayout
      title="Sign in to Prologue"
      footer={
        <>
          New to Prologue?{' '}
          <Link to="/sign-up" className="font-medium text-primary underline-offset-4 hover:underline">
            Create an account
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
            <div className="flex items-baseline justify-between gap-2">
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Link to="/forgot-password" className="text-small font-medium text-primary underline-offset-4 hover:underline">
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-9"
            />
          </Field>
          <Field orientation="horizontal">
            <Checkbox id="remember" checked={remember} onCheckedChange={(checked) => setRemember(checked === true)} />
            <div className="flex flex-col gap-0.5">
              <FieldLabel htmlFor="remember" className="font-normal">
                Remember this device for {REMEMBER_DAYS} days
              </FieldLabel>
              <FieldDescription className="text-small">Otherwise you’re signed out when you close this tab.</FieldDescription>
            </div>
          </Field>
          <FormError error={signIn.error} />
          {unconfirmed ? <ResendConfirmation email={email.trim()} /> : null}
          <Button type="submit" className="h-9" disabled={signIn.isPending}>
            {signIn.isPending ? 'Signing in…' : 'Sign in'}
          </Button>
        </FieldGroup>
      </form>
    </AuthLayout>
  )
}
