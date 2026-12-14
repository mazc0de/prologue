// Issue a new set of Recovery Codes. Shown once; only hashes are stored.
// Replacing an existing set needs a fresh Authenticator Code, so a stolen session cannot mint codes.
import { admin, getCaller, requireAal2, verifyAuthenticatorCode } from '../_shared/auth.ts'
import { handle, HttpError, json } from '../_shared/http.ts'
import { generateRecoveryCodes, hashRecoveryCode } from '../_shared/recovery-codes.ts'

Deno.serve(
  handle(async (req, body) => {
    const caller = await getCaller(req)
    requireAal2(caller)

    const { count, error: countError } = await admin
      .from('recovery_codes')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', caller.userId)
      .is('used_at', null)
    if (countError) throw countError
    if ((count ?? 0) > 0) {
      if (typeof body.code !== 'string') throw new HttpError(403, 'Enter your Authenticator Code to replace your Recovery Codes')
      await verifyAuthenticatorCode(caller, body.code)
    }

    const codes = generateRecoveryCodes()
    const hashes = await Promise.all(codes.map(hashRecoveryCode))
    const { error: deleteError } = await admin.from('recovery_codes').delete().eq('user_id', caller.userId)
    if (deleteError) throw deleteError
    const { error } = await admin
      .from('recovery_codes')
      .insert(hashes.map((code_hash) => ({ user_id: caller.userId, code_hash })))
    if (error) throw error

    return json({ codes })
  }),
)
