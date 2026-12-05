import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

export const SUPABASE_URL = 'https://pcsyszysizjastsmmzqs.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_G0qCUN8QuZdCh_N8MhUjKw_66-COOPZ';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

export async function getStudioSettings() {
  const { data, error } = await supabase
    .from('studio_settings')
    .select('*')
    .eq('id', 1)
    .single();

  if (error) throw error;
  return data;
}

