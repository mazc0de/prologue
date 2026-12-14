import { useState, type FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Fact, FactCopyAction } from '@/components/fact/fact'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/auth/auth-context'
import { AuthLayout, FormError } from '@/auth/auth-layout'
import { CodeInput } from '@/auth/code-input'
import { authErrorMessage } from '@/auth/messages'

/** Starts a fresh TOTP enrolment, clearing any half-finished one from an earlier visit. */
async function enrollAuthenticator() {
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors()
  if (listError) throw authErrorMessage(listError)
  for (const factor of factors.all) {
    if (factor.factor_type === 'totp' && factor.status === 'unverified') {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id })
      if (error) throw authErrorMessage(error)
    }
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Prologue',
    issuer: 'Prologue',
  })
  if (error) throw authErrorMessage(error)
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret }
}

export function SetupAuthenticator() {
  const { session, signOut } = useAuth()
  const [code, setCode] = useState('')

  // A query, not an effect: dedupes React's double mount, so only one enrolment starts.
  const enrollment = useQuery({
    queryKey: ['auth', 'enrollment', session?.user.id],
    queryFn: enrollAuthenticator,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnReconnect: false,
  })

  const verify = useMutation({
    mutationFn: async () => {
      if (!enrollment.data) return
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enrollment.data.factorId, code })
      if (error) throw authErrorMessage(error)
      // The session is now aal2; AuthGate moves on to the Recovery Codes.
    },
    onError: () => setCode(''),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    verify.mutate()
  }

  return (
    <AuthLayout
      title="Link an authenticator app"
      description="Prologue asks for a code from your phone every time you sign in. Scan this QR code with Google Authenticator, 1Password or a similar app."
      footer={
        <button type="button" className="font-medium text-primary underline-offset-4 hover:underline" onClick={() => void signOut()}>
          Sign out
        </button>
      }
    >
      {enrollment.isPending ? (
        <div className="aspect-square w-44 animate-pulse rounded-lg bg-muted" aria-label="Preparing QR code" />
      ) : enrollment.isError ? (
        <div className="flex flex-col items-start gap-3">
          <FormError error={enrollment.error} />
          <Button variant="outline" onClick={() => void enrollment.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <FieldGroup>
            <div className="w-fit rounded-lg border border-border bg-white p-2.5">
              <img src={enrollment.data.qrCode} alt="QR code for your authenticator app" className="size-40" />
            </div>
            <Fact
              mono
              name={enrollment.data.secret}
              gloss="Can’t scan? Enter this key in the app instead."
              action={<FactCopyAction value={enrollment.data.secret} />}
            />
            <Field>
              <FieldLabel htmlFor="code">Authenticator Code</FieldLabel>
              <CodeInput id="code" value={code} onChange={setCode} aria-invalid={verify.isError || undefined} />
            </Field>
            <FormError error={verify.error} />
            <Button type="submit" className="h-9" disabled={code.length !== 6 || verify.isPending}>
              {verify.isPending ? 'Checking…' : 'Link authenticator'}
            </Button>
          </FieldGroup>
        </form>
      )}
    </AuthLayout>
  )
}
