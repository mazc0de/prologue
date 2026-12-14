// Reveal or copy an Env: Editors only, with a fresh Authenticator Code every time (ADR 0002).
import { admin, getCaller, requireAal2, requireEditor, verifyAuthenticatorCode } from '../_shared/auth.ts'
import { envKey, fromByteaHex, openEnv } from '../_shared/env-crypto.ts'
import { handle, HttpError, json, requireString, requireUuid } from '../_shared/http.ts'

Deno.serve(
  handle(async (req, body) => {
    const caller = await getCaller(req)
    requireAal2(caller)
    const envId = requireUuid(body, 'envId')
    const code = requireString(body, 'code', 6)
    const action = body.action === 'copy' ? 'copy' : 'reveal'

    // Read through RLS: a caller who cannot see the Project gets a 404, not a hint.
    const { data: env } = await caller.db
      .from('envs')
      .select('id, name, project_id, projects(name, workspace_id)')
      .eq('id', envId)
      .maybeSingle()
    if (!env) throw new HttpError(404, 'Env not found')
    await requireEditor(caller, env.project_id)
    await verifyAuthenticatorCode(caller, code)

    const { data: secret, error } = await admin
      .from('env_secrets')
      .select('ciphertext, iv')
      .eq('env_id', envId)
      .maybeSingle()
    if (error) throw error
    const content = secret
      ? await openEnv(await envKey(), envId, {
          ciphertext: fromByteaHex(secret.ciphertext),
          iv: fromByteaHex(secret.iv),
        })
      : ''

    // Fail closed: no log row, no contents.
    const project = env.projects as unknown as { name: string; workspace_id: string }
    const { error: logError } = await admin.from('env_access_logs').insert({
      workspace_id: project.workspace_id,
      project_id: env.project_id,
      env_id: env.id,
      user_id: caller.userId,
      project_name: project.name,
      env_name: env.name,
      user_email: caller.email,
      action,
    })
    if (logError) throw logError

    return json({ content })
  }),
)
