import { createClient } from '@supabase/supabase-js';

// Fallbacks keep `next build` working before .env.local exists.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321';
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'public-anon-key-placeholder';

export const supabase = createClient(url, anon, {
  auth: { persistSession: true, autoRefreshToken: true },
});

export const supabaseConfigured =
  !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
