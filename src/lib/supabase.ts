import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/* Accept the URL however it was pasted: trims spaces, trailing slashes and an API path such as
   /rest/v1 (Supabase shows that "API URL" next to the Project URL, and both look alike). */
const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const url = rawUrl ? rawUrl.replace(/\/+$/, '').replace(/\/(rest|auth|storage|realtime)\/v1$/i, '').replace(/\/+$/, '') : undefined
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

/** True when the Supabase env vars are set. Without them the app runs in local demo mode. */
export const supabaseConfigured = Boolean(url && anonKey)

/** Base project URL and public anon key (both safe to expose in the browser). */
export const supabaseUrl = url
export const supabaseAnonKey = anonKey

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null
