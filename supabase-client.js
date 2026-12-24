import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export const SUPABASE_URL = 'https://dpjvzlmanofecloqvvdz.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_3BRiPpsJ7VQLvISXkl6cXQ_zn0arRUb';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true }
});
