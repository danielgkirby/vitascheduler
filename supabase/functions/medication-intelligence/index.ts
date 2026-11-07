import { createClient } from '@supabase/supabase-js';
import { intelligenceHandler } from '../_shared/intelligence/handler.ts';
import { databaseStore } from '../_shared/intelligence/store.ts';
import { configuredProvider } from '../_shared/intelligence/provider.ts';

const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } });
const provider = configuredProvider(Deno.env.get('AI_PROVIDER') ?? 'groq', Deno.env.get('GROQ_API_KEY') ?? '', Deno.env.get('AI_MODEL') ?? '');
Deno.serve(intelligenceHandler({
  store: databaseStore(db), provider,
  origins: (Deno.env.get('APP_ORIGINS') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  async authenticate(token) {
    if (!token) return null;
    const { data, error } = await db.auth.getUser(token);
    return error ? null : data.user?.id ?? null;
  },
  async limit(userId) {
    const { data, error } = await db.rpc('consume_intelligence_request', { subject_id: userId });
    if (error) throw new Error('Rate limiting is unavailable.');
    return data === true;
  },
}));
