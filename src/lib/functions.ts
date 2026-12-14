import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

/** Calls an Edge Function and turns its `{ error }` body into a thrown Error with that message. */
export async function callFunction<T>(name: string, body: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body })
  if (!error) return data as T
  if (error instanceof FunctionsHttpError) {
    const payload = (await error.context.json().catch(() => null)) as { error?: string } | null
    throw new Error(payload?.error ?? 'Something went wrong. Try again.')
  }
  throw new Error('Could not reach Prologue. Check your connection and try again.')
}
