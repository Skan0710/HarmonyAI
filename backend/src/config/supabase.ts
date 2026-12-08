import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { Database } from '../types/database.types';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
// The service-role key bypasses row-level security, which is what lets this
// trusted server use tables that are locked to everyone else (see
// migrations/20260912_enable_rls_lockdown.sql). It must never reach the frontend.
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const supabaseKey = serviceRoleKey || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY) are required. Set them in your .env file.');
}

if (!serviceRoleKey) {
  console.warn(
    '[Database] SUPABASE_SERVICE_ROLE_KEY is not set; using the anon key. Tables with row-level security ' +
      '(notifications, user_integrations, song_lyrics_index) will be unreadable.'
  );
}

export const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const checkSupabaseConnection = async (): Promise<boolean> => {
  try {
    const { error } = await supabase.from('genres').select('id').limit(1);
    if (error) {
      console.error('[Database] Supabase connection check failed:', error.message);
      return false;
    }
    console.log('[Database] Supabase connected successfully');
    return true;
  } catch (err) {
    console.error('[Database] Supabase connection error:', err instanceof Error ? err.message : err);
    return false;
  }
};
