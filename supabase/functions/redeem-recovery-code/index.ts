// Use a Recovery Code after signing in with email and password (aal1): removes the lost
// authenticator so the user can link a new one. Also the only way to reset a Workspace Owner.
import { admin, getCaller } from '../_shared/auth.ts'
import { handle, HttpError, json, requireString } from '../_shared/http.ts'
import { hashRecoveryCode } from '../_shared/recovery-codes.ts'

Deno.serve(
  handle(async (req, body) => {
    const caller = await getCaller(req)
    const codeHash = await hashRecoveryCode(requireString(body, 'code', 40))

    // Mark used atomically: only one request can take a given code.
    const { data: used, error } = await admin
      .from('recovery_codes')
      .update({ used_at: new Date().toISOString() })
      .eq('user_id', caller.userId)
      .eq('code_hash', codeHash)
      .is('used_at', null)
      .select('id')
    if (error) throw error
    if (!used?.length) throw new HttpError(403, 'That Recovery Code is not valid')

    const { data: factors, error: listError } = await admin.auth.admin.mfa.listFactors({ userId: caller.userId })
    if (listError) throw listError
    for (const factor of factors.factors) {
      const { error: deleteError } = await admin.auth.admin.mfa.deleteFactor({ userId: caller.userId, id: factor.id })
      if (deleteError) throw deleteError
    }

    // The remaining codes belong to the old authenticator; a new set is issued after linking.
    await admin.from('recovery_codes').delete().eq('user_id', caller.userId)

    return json({ ok: true })
  }),
)
