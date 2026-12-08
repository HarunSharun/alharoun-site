import { createClient } from '@supabase/supabase-js'

// The Supabase connection. The URL and the public "anon" key come from the .env file
// (see .env.example). Never put the service_role key in this site: everything here is public.
const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// null when the two values are missing, so pages can show a plain message instead of crashing.
export const supabase = url && anonKey ? createClient(url, anonKey) : null
