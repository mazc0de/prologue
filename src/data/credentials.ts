import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { TablesInsert } from '@/lib/database.types'
import { dataError } from '@/data/errors'

const credentialsKey = (projectId: string) => ['credentials', projectId] as const

export type CredentialField = { id: string; name: string; value: string; is_secret: boolean; position: number }
export type Credential = { id: string; label: string; position: number; fields: CredentialField[] }

/** A Project's Credentials. Viewers receive no secret fields at all (RLS), not masked ones. */
export function useCredentials(projectId: string) {
  return useQuery({
    queryKey: credentialsKey(projectId),
    queryFn: async (): Promise<Credential[]> => {
      const { data, error } = await supabase
        .from('credentials')
        .select('id, label, position, credential_fields(id, name, value, is_secret, position)')
        .eq('project_id', projectId)
        .order('position')
        .order('created_at')
      if (error) throw dataError(error)
      return data.map(({ credential_fields, ...credential }) => ({
        ...credential,
        fields: [...credential_fields].sort((a, b) => a.position - b.position),
      }))
    },
  })
}

export type CredentialDraft = {
  id?: string
  label: string
  fields: { id?: string; name: string; value: string; is_secret: boolean }[]
}

/** Creates or updates a Credential and its fields: removed fields are deleted, the rest saved in order. */
export function useSaveCredential(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (draft: CredentialDraft) => {
      let credentialId = draft.id
      if (credentialId) {
        const { error } = await supabase.from('credentials').update({ label: draft.label.trim() }).eq('id', credentialId)
        if (error) throw dataError(error)
      } else {
        const { data, error } = await supabase
          .from('credentials')
          .insert({ project_id: projectId, label: draft.label.trim(), position: Date.now() })
          .select('id')
          .single()
        if (error) throw dataError(error)
        credentialId = data.id
      }

      const kept = draft.fields.filter((field) => field.id).map((field) => field.id as string)
      if (draft.id) {
        let removal = supabase.from('credential_fields').delete().eq('credential_id', credentialId)
        if (kept.length) removal = removal.not('id', 'in', `(${kept.join(',')})`)
        const { error } = await removal
        if (error) throw dataError(error)
      }

      const rows = draft.fields.map((field, index) => ({
        name: field.name.trim(),
        value: field.value,
        is_secret: field.is_secret,
        position: index + 1,
      }))
      for (const [index, field] of draft.fields.entries()) {
        if (!field.id) continue
        const { error } = await supabase.from('credential_fields').update(rows[index]).eq('id', field.id)
        if (error) throw dataError(error)
      }
      // project_id is filled in by a trigger; clients may not set it (column grants).
      const inserts = draft.fields
        .map((field, index) => (field.id ? null : { ...rows[index], credential_id: credentialId }))
        .filter((row) => row !== null) as TablesInsert<'credential_fields'>[]
      if (inserts.length) {
        const { error } = await supabase.from('credential_fields').insert(inserts)
        if (error) throw dataError(error)
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: credentialsKey(projectId) }),
  })
}

export function useDeleteCredential(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (credentialId: string) => {
      const { error } = await supabase.from('credentials').delete().eq('id', credentialId)
      if (error) throw dataError(error)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: credentialsKey(projectId) }),
  })
}
