import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Publishable client key for Realtime only. Never put a secret or service_role key here. */
export const SUPABASE_URL = 'https://vlubgmlvelzqghlotiex.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_nRs2SxPif7sDkQE3kk0tcA_OW2QTHQG';

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      realtime: {
        worker: false,
        params: {
          eventsPerSecond: 30,
        },
      },
    });
  }
  return client;
}
