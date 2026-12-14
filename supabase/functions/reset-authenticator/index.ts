// A Workspace Owner or Admin resets a member's authenticator; the member links a new one at next sign-in.
// Nobody can reset a Workspace Owner this way: Owners use a Recovery Code (HANDOFF.md › Auth).
import { admin, getCaller, requireAal2 } from '../_shared/auth.ts'
import { handle, HttpError, json, requireUuid } from '../_shared/http.ts'

Deno.serve(
  handle(async (req, body) => {
    const caller = await getCaller(req)
    requireAal2(caller)
    const workspaceId = requireUuid(body, 'workspaceId')
    const userId = requireUuid(body, 'userId')
    if (userId === caller.userId) throw new HttpError(400, 'Use a Recovery Code to reset your own authenticator')

    const { data: members, error } = await admin
      .from('workspace_members')
      .select('user_id, role')
      .eq('workspace_id', workspaceId)
      .in('user_id', [caller.userId, userId])
    if (error) throw error
    const callerRole = members?.find((m) => m.user_id === caller.userId)?.role
    const target = members?.find((m) => m.user_id === userId)
    if (callerRole !== 'owner' && callerRole !== 'admin') {
      throw new HttpError(403, 'Only Workspace Owners and Admins can reset an authenticator')
    }
    if (!target) throw new HttpError(404, 'Not a member of this Workspace')

    // Owning any Workspace protects the account, not just owning this one: otherwise an Admin here
    // could weaken the Owner of another Workspace to password-only.
    const { count, error: ownerError } = await admin
      .from('workspace_members')
      .select('workspace_id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('role', 'owner')
    if (ownerError) throw ownerError
    if ((count ?? 0) > 0) throw new HttpError(403, 'A Workspace Owner can only reset their authenticator with a Recovery Code')

    const { data: factors, error: listError } = await admin.auth.admin.mfa.listFactors({ userId })
    if (listError) throw listError
    for (const factor of factors.factors) {
      const { error: deleteError } = await admin.auth.admin.mfa.deleteFactor({ userId, id: factor.id })
      if (deleteError) throw deleteError
    }
    await admin.from('recovery_codes').delete().eq('user_id', userId)
    // Sign them out everywhere, so the next sign-in asks them to link a new authenticator.
    const { error: sessionsError } = await admin.rpc('end_user_sessions', { p_user_id: userId })
    if (sessionsError) throw sessionsError

    return json({ ok: true })
  }),
)
