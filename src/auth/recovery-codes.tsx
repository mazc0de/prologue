import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { callFunction } from '@/lib/functions'
import { recoveryCodeCountKey, useAuth } from '@/auth/auth-context'
import { AuthLayout, FormError } from '@/auth/auth-layout'
import { RecoveryCodeList } from '@/auth/recovery-code-list'

/** Issues the first set of Recovery Codes and shows them once (needs-recovery-codes). */
export function RecoveryCodesSetup() {
  const { session, signOut } = useAuth()
  const queryClient = useQueryClient()
  const userId = session?.user.id ?? ''
  const [saved, setSaved] = useState(false)

  // Issued once per visit; a query so React's double mount cannot issue two sets.
  const issued = useQuery({
    queryKey: ['auth', 'issue-recovery-codes', userId],
    queryFn: () => callFunction<{ codes: string[] }>('recovery-codes'),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnReconnect: false,
  })

  const finish = useMutation({
    mutationFn: async () => {
      queryClient.removeQueries({ queryKey: ['auth', 'issue-recovery-codes'] })
      await queryClient.invalidateQueries({ queryKey: recoveryCodeCountKey(userId) })
    },
  })

  const codes = issued.data?.codes ?? []

  return (
    <AuthLayout
      wide
      title="Save your Recovery Codes"
      description="If you lose your phone, a Recovery Code lets you sign in and link a new authenticator. Each code works once. This is the only time they’re shown."
      footer={
        <button type="button" className="font-medium text-primary underline-offset-4 hover:underline" onClick={() => void signOut()}>
          Sign out
        </button>
      }
    >
      {issued.isPending ? (
        <div className="h-48 animate-pulse rounded-lg bg-muted" aria-label="Issuing Recovery Codes" />
      ) : issued.isError ? (
        <div className="flex flex-col items-start gap-3">
          <FormError error={issued.error} />
          <Button variant="outline" onClick={() => void issued.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <RecoveryCodeList codes={codes} email={session?.user.email ?? ''} />
          <Field orientation="horizontal">
            <Checkbox id="saved" checked={saved} onCheckedChange={(checked) => setSaved(checked === true)} />
            <FieldLabel htmlFor="saved" className="font-normal">
              I’ve saved these codes somewhere safe, like a password manager.
            </FieldLabel>
          </Field>
          <Button className="h-9" disabled={!saved || finish.isPending} onClick={() => finish.mutate()}>
            Continue to Prologue
          </Button>
        </div>
      )}
    </AuthLayout>
  )
}
