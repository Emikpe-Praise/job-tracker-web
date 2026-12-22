import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Supabase-ready: returns null until env vars are set, app then uses local storage.
// Set NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local / Vercel.
// Anon key + Row Level Security (see supabase/schema.sql) is the safe browser setup.
// Never put a service-role key in the browser or in git.
let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  if (!client) client = createClient(url, anon);
  return client;
}
export const supabaseConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
