// Supabase configuration – the ONLY place the Supabase client is created.
// Every service file imports `supabase` from here.
import { createClient } from '@supabase/supabase-js' // official Supabase JavaScript library

const url = import.meta.env.VITE_SUPABASE_URL          // project URL, read from the .env file
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY // public (anon/publishable) key, safe in the browser

// true when both values are present, so the app can show a helpful message if .env is missing
export const isSupabaseConfigured = Boolean(url && anonKey && !url.includes('your-project-ref'))

// Create one shared client for the whole app.
export const supabase = createClient(
  isSupabaseConfigured ? url : 'https://placeholder.supabase.co', // placeholder keeps the app from crashing
  isSupabaseConfigured ? anonKey : 'placeholder-key',            // when .env is not filled in yet
  {
    auth: {
      persistSession: true,     // remember the login in localStorage
      autoRefreshToken: true,   // renew the login token before it expires
      detectSessionInUrl: true, // read tokens from e-mail verification / reset-password links
    },
  },
)

export const COMPLAINT_BUCKET = 'complaint-images' // name of the private Storage bucket for complaint photos
