import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/supabase';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Cloudflare's preview builds don't have these. Pages still have to show, just without live data.
if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing Supabase environment variables');
}

export const supabase = createClient<Database>(supabaseUrl || 'https://missing.invalid', supabaseAnonKey || 'missing', {
  // Nobody signs in here
  auth: { persistSession: false, autoRefreshToken: false },
});
