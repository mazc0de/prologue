// Create or update an Env: contents are encrypted on the way in. Editing means reveal first, then save.
import { admin, getCaller, requireAal2, requireEditor } from '../_shared/auth.ts'
import { countVariables, envKey, sealEnv, toByteaHex } from '../_shared/env-crypto.ts'
import { handle, HttpError, json, requireString, requireUuid } from '../_shared/http.ts'

const MAX_CONTENT_LENGTH = 100_000

Deno.serve(
  handle(async (req, body) => {
    const caller = await getCaller(req)
    requireAal2(caller)
    const projectId = requireUuid(body, 'projectId')
    const name = requireString(body, 'name', 80).trim()
    const content = typeof body.content === 'string' ? body.content : ''
    if (content.length > MAX_CONTENT_LENGTH) throw new HttpError(400, 'Env contents are too long')
    const envIdInput = body.envId == null ? null : requireUuid(body, 'envId')

    await requireEditor(caller, projectId)

    const { data: project, error: projectError } = await caller.db
      .from('projects')
      .select('name, workspace_id')
      .eq('id', projectId)
      .single()
    if (projectError) throw new HttpError(404, 'Project not found')

    const fields = { name, variable_count: countVariables(content), updated_by: caller.userId }
    let envId: string
    if (envIdInput) {
      const { data, error } = await admin
        .from('envs')
        .update(fields)
        .eq('id', envIdInput)
        .eq('project_id', projectId)
        .select('id')
        .maybeSingle()
      if (error?.code === '23505') throw new HttpError(409, `An Env named "${name}" already exists`)
      if (error) throw error
      if (!data) throw new HttpError(404, 'Env not found')
      envId = data.id
    } else {
      const { data, error } = await admin
        .from('envs')
        .insert({ ...fields, project_id: projectId })
        .select('id')
        .single()
      if (error?.code === '23505') throw new HttpError(409, `An Env named "${name}" already exists`)
      if (error) throw error
      envId = data.id
    }

    const sealed = await sealEnv(await envKey(), envId, content)
    const { error: secretError } = await admin.from('env_secrets').upsert({
      env_id: envId,
      ciphertext: toByteaHex(sealed.ciphertext),
      iv: toByteaHex(sealed.iv),
      key_version: sealed.keyVersion,
      updated_at: new Date().toISOString(),
    })
    if (secretError) throw secretError

    const { error: logError } = await admin.from('env_access_logs').insert({
      workspace_id: project.workspace_id,
      project_id: projectId,
      env_id: envId,
      user_id: caller.userId,
      project_name: project.name,
      env_name: name,
      user_email: caller.email,
      action: 'update',
    })
    if (logError) throw logError

    return json({ envId, variableCount: fields.variable_count })
  }),
)
