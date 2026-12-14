import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/auth/auth-context'
import { dataError } from '@/data/errors'

export const profileKey = (userId: string) => ['profile', userId] as const

export function useCurrentUserId(): string {
  const { session } = useAuth()
  if (!session) throw new Error('No signed-in user')
  return session.user.id
}

export function useProfile() {
  const userId = useCurrentUserId()
  return useQuery({
    queryKey: profileKey(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, display_name, last_workspace_id')
        .eq('id', userId)
        .single()
      if (error) throw dataError(error)
      return data
    },
  })
}

export function useUpdateProfile() {
  const userId = useCurrentUserId()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (changes: { display_name?: string; last_workspace_id?: string | null }) => {
      const { error } = await supabase.from('profiles').update(changes).eq('id', userId)
      if (error) throw dataError(error)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKey(userId) }),
  })
}

/** The name to show for a person: their display name, else their email. */
export function personName(person: { display_name: string; email: string }): string {
  return person.display_name.trim() || person.email
}
