// Must run before createClient: it reads the password-reset link from the URL
// before supabase-js consumes and clears it.
import '@/lib/passwordRecovery';
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(url, anonKey);
